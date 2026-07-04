import type { Field, TaskConfig } from 'payload'

import { calculateFeatureUser } from './calculate-feature-user'
import { buildMatchVectorFromFeatureScores } from './feature-vector'
import { FeatureUser } from '@/payload-types'

type Id = number | string

type ProfileDoc = {
  id: Id
}

type StoreViewEventDoc = {
  id?: Id
  profile?: Id | { id?: Id | null } | null
  is_used_calc?: boolean | null
}

type FeatureUserDoc = {
  id: Id
  status?: 'active' | 'draft' | 'needs_update' | null
}

type FeatureUserUpsertData = Omit<FeatureUser, 'id' | 'createdAt' | 'updatedAt'>

const STORE_VIEW_DAILY_EVENT_BATCH_LIMIT = 50

type RecalculateFeatureUsersTaskIO = {
  input: {
    profileId?: Id
    limit?: number
    onlyNeedsUpdate?: boolean
  }
  output: {
    targetCount: number
    processed: number
    updated: number
    skipped: number
    failed: number
    usedStoreViewEventCount: number
    summary: string
    failureDetails: Array<{
      profileId: Id
      message: string
    }>
  }
}

const inputSchema: Field[] = [
  {
    name: 'profileId',
    type: 'text',
    required: false,
  },
  {
    name: 'limit',
    type: 'number',
    required: false,
    min: 1,
  },
  {
    name: 'onlyNeedsUpdate',
    type: 'checkbox',
    required: false,
    defaultValue: false,
  },
]

const outputSchema: Field[] = [
  { name: 'targetCount', type: 'number', required: true },
  { name: 'processed', type: 'number', required: true },
  { name: 'updated', type: 'number', required: true },
  { name: 'skipped', type: 'number', required: true },
  { name: 'failed', type: 'number', required: true },
  { name: 'usedStoreViewEventCount', type: 'number', required: true },
  { name: 'summary', type: 'text', required: true },
  {
    name: 'failureDetails',
    type: 'array',
    fields: [
      { name: 'profileId', type: 'text', required: true },
      { name: 'message', type: 'text', required: true },
    ],
  },
]

export const recalculateFeatureUsersTask: TaskConfig<RecalculateFeatureUsersTaskIO> =
  {
    slug: 'recalculateFeatureUsers',
    label: 'Recalculate Feature Users',
    schedule: [
      {
        cron: '0 3 * * *',
        queue: 'feature-users',
      },
    ],
    inputSchema,
    outputSchema,
    handler: async ({ input, req }) => {
      // 하나씩 처리하는 구조는 아님
      const profileId = input?.profileId
      const limit = input?.limit
      const onlyNeedsUpdate = Boolean(input?.onlyNeedsUpdate)

      let processed = 0
      let updated = 0
      let failed = 0
      let skipped = 0
      let usedStoreViewEventCount = 0
      const failureDetails: Array<{ profileId: Id; message: string }> = []
      const startedAt = Date.now()

      // const find = req.payload.find as (args: {
      //   collection: string
      //   where?: unknown
      //   limit?: number
      //   depth?: number
      //   overrideAccess?: boolean
      //   pagination?: boolean
      //   sort?: string
      // }) => Promise<{ docs?: unknown[] }>

      // const create = req.payload.create as (args: {
      //   collection: string
      //   data: Record<string, unknown>
      //   depth?: number
      //   overrideAccess?: boolean
      // }) => Promise<unknown>

      // TODO: onboarding 완료 직후의 계산은 job이 아니라 애플리케이션 로직에서 직접 실행한다.
      // profileId는 관리자/debug 수동 실행용으로만 유지한다.
      const isManualProfileRun =
        typeof profileId === 'string' || typeof profileId === 'number'
      let batchTargetProfileIds: Id[] = []

      const profilesResult = await (async () => {
        if (isManualProfileRun) {
          return req.payload.find({
            collection: 'profiles',
            where: { id: { equals: profileId } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
            pagination: false,
          })
        }

        const unusedEventsResult = await req.payload.find({
          collection: 'store_view_events',
          where: {
            or: [
              { is_used_calc: { equals: false } },
              { is_used_calc: { not_equals: true } },
            ],
          },
          limit: STORE_VIEW_DAILY_EVENT_BATCH_LIMIT,
          depth: 0,
          overrideAccess: true,
          pagination: false,
          sort: '-last_active_at',
        })

        const unusedEvents = (unusedEventsResult.docs ?? []).filter(
          (doc) => typeof doc === 'object' && doc !== null,
        )

        if (unusedEvents.length === 0) {
          req.payload.logger.info({
            msg: '[recalculateFeatureUsers] skipped batch because no unused store_view_events were found',
          })
          return { docs: [] }
        }

        const candidateProfileIds = new Set<Id>()
        for (const event of unusedEvents) {
          const profile = event.profile
          const profileIdFromEvent =
            typeof profile === 'string' || typeof profile === 'number'
              ? profile
              : typeof profile === 'object' &&
                  profile !== null &&
                  'id' in profile &&
                  (typeof profile.id === 'string' ||
                    typeof profile.id === 'number')
                ? profile.id
                : null

          if (profileIdFromEvent != null) {
            candidateProfileIds.add(profileIdFromEvent)
          }
        }

        if (candidateProfileIds.size === 0) {
          req.payload.logger.info({
            msg: '[recalculateFeatureUsers] skipped batch because no usable profile ids were found in store_view_events',
          })
          return { docs: [] }
        }

        batchTargetProfileIds = [...candidateProfileIds]

        return req.payload.find({
          collection: 'profiles',
          where: {
            id: {
              in: batchTargetProfileIds,
            },
          },
          limit: batchTargetProfileIds.length,
          depth: 0,
          overrideAccess: true,
          pagination: false,
          sort: 'id',
        })
      })()

      const profiles = (profilesResult.docs ?? []).filter(
        (doc) =>
          typeof (doc as ProfileDoc | null)?.id === 'string' ||
          typeof (doc as ProfileDoc | null)?.id === 'number',
      )

      const targetCount = isManualProfileRun
        ? profiles.length
        : batchTargetProfileIds.length

      req.payload.logger.info({
        msg: '[recalculateFeatureUsers] started',
        targetCount,
        profileId,
        limit,
        onlyNeedsUpdate,
      })

      for (const profile of profiles) {
        try {
          const featureUsersResult = await req.payload.find({
            collection: 'feature_users',
            where: { profile: { equals: profile.id } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
            pagination: false,
          })

          const existing = (featureUsersResult.docs?.[0] ??
            null) as FeatureUserDoc | null
          const existingStatus = existing?.status ?? null
          const shouldProcess =
            !onlyNeedsUpdate ||
            existingStatus === 'draft' ||
            existingStatus === 'needs_update'

          if (!shouldProcess) {
            skipped += 1
            req.payload.logger.info({
              msg: '[recalculateFeatureUsers] skipped profile because feature_user is not pending update',
              profileId: profile.id,
              existingStatus,
            })
            continue
          }

          const result = await calculateFeatureUser({ profile, req })

          processed += 1

          if (!result.should_update) {
            skipped += 1
            req.payload.logger.info({
              msg: '[recalculateFeatureUsers] skipped profile because calculation returned no update',
              profileId: profile.id,
              skipReason: result.skip_reason,
            })
            continue
          }

          const matchVector =
            Object.keys(result.match_vector ?? {}).length > 0
              ? result.match_vector
              : buildMatchVectorFromFeatureScores(result.feature_scores ?? [])

          const featureUserData: FeatureUserUpsertData = {
            profile: profile.id,
            status: result.status,
            preference_completeness: result.preference_completeness,
            confidence_score: result.confidence_score,
            feature_scores: result.feature_scores,
            match_vector: matchVector,
            summary: result.summary,
            strong_preferences: result.strong_preferences,
            weak_preferences: result.weak_preferences.map(
              ({ reason, type, value }) => ({
                reason,
                type,
                value,
              }),
            ),
            last_calculated_at: result.last_calculated_at,
          }

          if (existing?.id != null) {
            await req.payload.update({
              id: existing.id,
              collection: 'feature_users',
              data: featureUserData,
              depth: 0,
              overrideAccess: true,
            })
          } else {
            await req.payload.create({
              collection: 'feature_users',
              data: featureUserData,
              depth: 0,
              overrideAccess: true,
            })
          }

          const usedEventIds = result.used_store_view_event_ids.filter(
            (value): value is Id => value != null,
          )
          usedStoreViewEventCount += usedEventIds.length

          if (usedEventIds.length > 0) {
            await Promise.all(
              usedEventIds.map((eventId) =>
                req.payload.update({
                  id: eventId,
                  collection: 'store_view_events',
                  data: {
                    is_used_calc: true,
                  },
                  depth: 0,
                  overrideAccess: true,
                }),
              ),
            )
          }

          updated += 1
          req.payload.logger.info({
            msg: '[recalculateFeatureUsers] updated feature_user',
            profileId: profile.id,
            featureScoreCount: result.feature_scores.length,
            usedStoreViewEventCount: usedEventIds.length,
            status: result.status,
          })
        } catch (error) {
          failed += 1
          const message = error instanceof Error ? error.message : String(error)
          failureDetails.push({
            profileId: profile.id,
            message,
          })
          req.payload.logger.error({
            err: error instanceof Error ? error : new Error(String(error)),
            msg: '[recalculateFeatureUsers] failed',
            profileId: profile.id,
            message,
          })
        }
      }

      const durationMs = Date.now() - startedAt
      const summary = `target=${targetCount}, processed=${processed}, updated=${updated}, skipped=${skipped}, failed=${failed}, usedStoreViewEvents=${usedStoreViewEventCount}, durationMs=${durationMs}`

      req.payload.logger.info({
        msg: '[recalculateFeatureUsers] finished',
        targetCount,
        processed,
        updated,
        skipped,
        failed,
        usedStoreViewEventCount,
        durationMs,
      })

      return {
        output: {
          targetCount,
          processed,
          updated,
          skipped,
          failed,
          usedStoreViewEventCount,
          summary,
          failureDetails: failureDetails.slice(0, 50),
        },
        state: 'succeeded',
      }
    },
  }

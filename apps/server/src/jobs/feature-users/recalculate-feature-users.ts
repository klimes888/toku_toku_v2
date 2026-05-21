import type { Field, TaskConfig } from 'payload'

import { calculateFeatureUser } from './calculate-feature-user'
import { buildMatchVectorFromFeatureScores } from './feature-vector'

type Id = number | string

type ProfileDoc = {
  id: Id
}

type FeatureUserDoc = {
  id: Id
  status?: 'active' | 'draft' | 'needs_update' | null
}

type RecalculateFeatureUsersTaskIO = {
  input: {
    profileId?: Id
    limit?: number
    onlyNeedsUpdate?: boolean
  }
  output: {
    processed: number
    updated: number
    failed: number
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
  { name: 'processed', type: 'number', required: true },
  { name: 'updated', type: 'number', required: true },
  { name: 'failed', type: 'number', required: true },
]

export const recalculateFeatureUsersTask: TaskConfig<RecalculateFeatureUsersTaskIO> = {
  slug: 'recalculateFeatureUsers',
  label: 'Recalculate Feature Users',
  inputSchema,
  outputSchema,
  handler: async ({ input, req }) => {
    const profileId = input?.profileId
    const limit = input?.limit
    const onlyNeedsUpdate = Boolean(input?.onlyNeedsUpdate)

    let processed = 0
    let updated = 0
    let failed = 0

    const find = req.payload.find as (args: {
      collection: string
      where?: unknown
      limit?: number
      depth?: number
      overrideAccess?: boolean
      pagination?: boolean
      sort?: string
    }) => Promise<{ docs?: unknown[] }>

    const create = req.payload.create as (args: {
      collection: string
      data: Record<string, unknown>
      depth?: number
      overrideAccess?: boolean
    }) => Promise<unknown>

    const update = req.payload.update as (args: {
      id: Id
      collection: string
      data: Record<string, unknown>
      depth?: number
      overrideAccess?: boolean
    }) => Promise<unknown>

    const profilesResult = await (async () => {
      if (typeof profileId === 'string' || typeof profileId === 'number') {
        return find({
          collection: 'profiles',
          where: { id: { equals: profileId } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          pagination: false,
        })
      }

      return find({
        collection: 'profiles',
        limit: typeof limit === 'number' ? limit : 50,
        depth: 0,
        overrideAccess: true,
        pagination: false,
        sort: 'id',
      })
    })()

    const profiles = (profilesResult.docs ?? []).filter(
      (doc): doc is ProfileDoc =>
        typeof (doc as ProfileDoc | null)?.id === 'string' ||
        typeof (doc as ProfileDoc | null)?.id === 'number',
    )

    for (const profile of profiles) {
      try {
        const featureUsersResult = await find({
          collection: 'feature_users',
          where: { profile: { equals: profile.id } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          pagination: false,
        })

        const existing = (featureUsersResult.docs?.[0] ?? null) as FeatureUserDoc | null
        const existingStatus = existing?.status ?? null
        const shouldProcess =
          !onlyNeedsUpdate ||
          existingStatus === 'draft' ||
          existingStatus === 'needs_update'

        if (!shouldProcess) {
          continue
        }

        const result = await calculateFeatureUser({ profile, req })

        processed += 1

        if (!result.should_update) {
          continue
        }

        const matchVector =
          Object.keys(result.match_vector ?? {}).length > 0
            ? result.match_vector
            : buildMatchVectorFromFeatureScores(result.feature_scores ?? [])

        const data: Record<string, unknown> = {
          profile: profile.id,
          status: result.status,
          preference_completeness: result.preference_completeness,
          confidence_score: result.confidence_score,
          feature_scores: result.feature_scores,
          match_vector: matchVector,
          summary: result.summary,
          strong_preferences: result.strong_preferences,
          weak_preferences: result.weak_preferences,
          last_calculated_at: result.last_calculated_at,
        }

        if (existing?.id != null) {
          await update({
            id: existing.id,
            collection: 'feature_users',
            data,
            depth: 0,
            overrideAccess: true,
          })
        } else {
          await create({
            collection: 'feature_users',
            data,
            depth: 0,
            overrideAccess: true,
          })
        }

        const usedEventIds = result.used_store_view_daily_event_ids.filter(
          (value): value is Id => value != null,
        )

        if (usedEventIds.length > 0) {
          await Promise.all(
            usedEventIds.map((eventId) =>
              update({
                id: eventId,
                collection: 'store_view_daily_events',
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
      } catch (error) {
        failed += 1
        req.payload.logger.error({
          err: error instanceof Error ? error : new Error(String(error)),
          msg: '[recalculateFeatureUsers] failed',
          profileId: profile.id,
        })
      }
    }

    return {
      output: {
        processed,
        updated,
        failed,
      },
      state: 'succeeded',
    }
  },
}

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import {
  buildFeatureMappingFields,
  createLocalizedJsonField,
  FEATURE_SURVEY_LOCALE_OPTIONS,
  FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS,
  FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS,
  FEATURE_SURVEY_SYNC_STATUS_OPTIONS,
} from './utils/shared'
import { prepareFeatureSurveyResponseData } from './utils/response-service'
import { syncFeatureUserSurveyForProfile } from '@/jobs/feature-users/sync-feature-user-survey'
import { syncFeatureUserForProfile } from '@/jobs/feature-users/sync-feature-user'
import type { Profile } from '@/payload-types'

export const FeatureSurveyResponses: ExtendCollectType = {
  slug: 'feature_survey_responses',
  tenantWrapper: 'exclude',
  labels: COLLECTION_LABELS.feature_survey_responses,
  admin: {
    useAsTitle: 'survey_key',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'profile',
      'survey_key',
      'status',
      'responded_question_count',
      'generated_feature_count',
      'generated_feature_type_count',
      'feature_user_sync_status',
      'updatedAt',
    ],
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        if (!data) return data
        return prepareFeatureSurveyResponseData(
          req,
          data,
          originalDoc as any,
        )
      },
    ],
    afterChange: [
      async ({ doc, req }) => {
        const syncGuard = req as typeof req & {
          __featureSurveyUserSyncing?: boolean
        }

        if (syncGuard.__featureSurveyUserSyncing) {
          return doc
        }

        const response = doc as
          | {
              feature_user_sync_status?: string | null
              generated_feature_count?: number | null
              id?: number | string
              profile?: number | string | { id?: number | string | null } | null
              status?: string | null
            }
          | null

        if (!response || response.status === 'skipped') {
          return doc
        }

        if ((response.generated_feature_count ?? 0) <= 0) {
          return doc
        }

        const profileId =
          typeof response.profile === 'number' || typeof response.profile === 'string'
            ? response.profile
            : typeof response.profile === 'object' &&
                response.profile !== null &&
                (typeof response.profile.id === 'number' ||
                  typeof response.profile.id === 'string')
              ? response.profile.id
              : null

        if (profileId == null) {
          return doc
        }

        syncGuard.__featureSurveyUserSyncing = true

        try {
          const profile = (await req.payload.findByID({
            collection: 'profiles',
            depth: 0,
            id: profileId,
            overrideAccess: true,
            req,
          })) as Profile

          const results = await Promise.allSettled([
            syncFeatureUserSurveyForProfile({
              profile,
              response: doc as any,
              req,
            }),
            syncFeatureUserForProfile({
              profile,
              req,
            }),
          ])

          const rejected = results.filter(
            (item): item is PromiseRejectedResult => item.status === 'rejected',
          )

          if (rejected.length > 0) {
            for (const item of rejected) {
              req.payload.logger.error({
                err:
                  item.reason instanceof Error
                    ? item.reason
                    : new Error(String(item.reason)),
                msg: '[feature_survey_responses] failed to sync derived feature profiles',
                profileId,
                responseId: response.id,
              })
            }

            const firstReason = rejected[0]?.reason
            throw firstReason instanceof Error
              ? firstReason
              : new Error(
                  String(firstReason ?? 'failed to sync derived profiles'),
                )
          }

          if (response.feature_user_sync_status !== 'applied' && response.id != null) {
            await req.payload.update({
              collection: 'feature_survey_responses',
              depth: 0,
              id: response.id,
              data: {
                feature_user_sync_status: 'applied',
              },
              overrideAccess: true,
              req,
            })
          }
        } catch (error) {
          req.payload.logger.error({
            err: error instanceof Error ? error : new Error(String(error)),
            msg: '[feature_survey_responses] failed to sync feature_user',
            responseId: response.id,
            profileId,
          })

          if (response.id != null) {
            try {
              await req.payload.update({
                collection: 'feature_survey_responses',
                depth: 0,
                id: response.id,
                data: {
                  feature_user_sync_status: 'failed',
                },
                overrideAccess: true,
                req,
              })
            } catch {
              // ignore secondary failure
            }
          }
        } finally {
          syncGuard.__featureSurveyUserSyncing = false
        }

        return doc
      },
    ],
  },
  fields: [
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      required: true,
      index: true,
      admin: {
        description: '응답한 유저 프로필입니다.',
      },
    },
    {
      name: 'survey',
      type: 'relationship',
      relationTo: 'feature_survey_definitions',
      required: true,
      index: true,
      admin: {
        description: '응답 시점에 사용된 앙케이트 정의입니다.',
      },
    },
    {
      name: 'survey_type',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: '응답 당시의 앙케이트 타입 스냅샷입니다.',
      },
    },
    {
      name: 'survey_version',
      type: 'number',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: '응답 당시의 앙케이트 버전 스냅샷입니다.',
      },
    },
    {
      name: 'survey_key',
      type: 'text',
      required: true,
      index: true,
      admin: {
        readOnly: true,
        description: 'type + version으로 만든 응답 시점의 식별 키입니다.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'in_progress',
      options: [...FEATURE_SURVEY_RESPONSE_STATUS_OPTIONS],
      index: true,
      admin: {
        description: '응답 진행 상태입니다.',
      },
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'system',
      options: [...FEATURE_SURVEY_RESPONSE_SOURCE_OPTIONS],
      admin: {
        description: '응답이 시작된 경로입니다.',
      },
    },
    {
      name: 'locale',
      type: 'select',
      required: true,
      defaultValue: 'ko',
      options: [...FEATURE_SURVEY_LOCALE_OPTIONS],
      admin: {
        description: '응답에 사용된 로케일입니다.',
      },
    },
    {
      name: 'presented_questions',
      dbName: 'shown_qs',
      type: 'array',
      admin: {
        readOnly: true,
        description: '실제로 사용자에게 노출된 문항 목록입니다.',
      },
      fields: [
        {
          name: 'question',
          type: 'relationship',
          relationTo: 'feature_survey_questions',
          required: true,
          admin: {
            description: '노출된 실제 문항입니다.',
          },
        },
        {
          name: 'question_key',
          type: 'text',
          required: true,
        },
        createLocalizedJsonField({
          name: 'question_title',
          label: 'Question Title',
          required: true,
          description: '응답 당시 노출된 문항 제목 스냅샷입니다.',
        }),
        {
          name: 'question_type',
          type: 'text',
          required: true,
        },
        {
          name: 'required',
          type: 'checkbox',
          defaultValue: false,
        },
        {
          name: 'is_randomized',
          type: 'checkbox',
          defaultValue: false,
        },
        {
          name: 'priority',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'order',
          type: 'number',
          defaultValue: 0,
        },
      ],
    },
    {
      name: 'answers',
      dbName: 'ans',
      type: 'array',
      fields: [
        {
          name: 'question',
          type: 'relationship',
          relationTo: 'feature_survey_questions',
          required: true,
        },
        {
          name: 'question_key',
          type: 'text',
          admin: {
            readOnly: true,
            description: '응답 시점의 문항 키 스냅샷입니다.',
          },
        },
        createLocalizedJsonField({
          name: 'question_title',
          label: 'Question Title',
          description: '응답 당시 선택한 문항 제목 스냅샷입니다.',
        }),
        {
          name: 'question_type',
          type: 'text',
          admin: {
            readOnly: true,
            description: '응답 시점의 문항 타입 스냅샷입니다.',
          },
        },
        {
          name: 'selected_option_keys',
          dbName: 'opt_keys',
          type: 'array',
          minRows: 0,
          admin: {
            description: '사용자가 선택한 option key 목록입니다.',
          },
          fields: [
            {
              name: 'key',
              type: 'text',
              required: true,
            },
          ],
        },
        {
          name: 'selected_options_snapshot',
          type: 'json',
          defaultValue: [],
          admin: {
            readOnly: true,
            description: '선택 당시의 선택지 스냅샷입니다.',
          },
        },
        {
          name: 'answer_payload',
          type: 'json',
          defaultValue: {},
          admin: {
            description: '원본 응답 payload를 그대로 보관하는 보조 필드입니다.',
          },
        },
        {
          name: 'resolved_feature_mappings',
          dbName: 'maps',
          type: 'array',
          admin: {
            readOnly: true,
            description: '선택 결과에서 계산된 feature mapping 스냅샷입니다.',
          },
          fields: buildFeatureMappingFields(),
        },
      ],
    },
    {
      name: 'resolved_feature_mappings',
      dbName: 'maps_total',
      type: 'array',
      admin: {
        readOnly: true,
        description: '응답 당시 계산된 전체 feature mapping 스냅샷입니다.',
      },
      fields: buildFeatureMappingFields(),
    },
    {
      name: 'responded_question_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '실제로 응답한 문항 수입니다.',
      },
    },
    {
      name: 'presented_question_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '이번 응답에 노출된 문항 수입니다.',
      },
    },
    {
      name: 'generated_feature_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '이번 응답에서 생성된 feature 개수입니다.',
      },
    },
    {
      name: 'generated_feature_type_count',
      type: 'number',
      defaultValue: 0,
      admin: {
        readOnly: true,
        description: '이번 응답에서 생성된 서로 다른 feature type 수입니다.',
      },
    },
    {
      name: 'feature_user_sync_status',
      type: 'select',
      required: true,
      defaultValue: 'idle',
      options: [...FEATURE_SURVEY_SYNC_STATUS_OPTIONS],
      index: true,
      admin: {
        description: 'feature_users 반영 상태입니다.',
      },
    },
    {
      name: 'started_at',
      type: 'date',
      admin: {
        description: '응답이 시작된 시각입니다.',
      },
    },
    {
      name: 'last_answered_at',
      type: 'date',
      admin: {
        description: '마지막으로 응답한 시각입니다.',
      },
    },
    {
      name: 'completed_at',
      type: 'date',
      admin: {
        description: '완료 처리된 시각입니다.',
      },
    },
    {
      name: 'skipped_at',
      type: 'date',
      admin: {
        description: '건너뛰기 처리된 시각입니다.',
      },
    },
  ],
  indexes: [
    {
      fields: ['profile', 'survey', 'status'],
    },
    {
      fields: ['profile', 'survey_type', 'survey_version'],
    },
    {
      fields: ['feature_user_sync_status', 'updatedAt'],
    },
  ],
}

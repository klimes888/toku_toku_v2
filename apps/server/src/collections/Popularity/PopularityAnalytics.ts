import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const PopularityAnalytics: ExtendCollectType = {
  slug: 'popularity_analytics',
  labels: COLLECTION_LABELS.popularity_analytics || {
    singular: 'Popularity Analytics',
    plural: 'Popularity Analytics',
  },
  admin: {
    group: ADMIN_GROUPS.INTELLIGENCE,
    useAsTitle: 'store',
    defaultColumns: [
      'store',
      'quantitative_total',
      'qualitative_total',
      'calculated_at',
      'is_published',
      'tenant_id',
    ],
  },
  indexes: [
    {
      fields: ['store', 'calculated_at'],
      unique: true,
    },
    {
      fields: ['calculated_at', 'is_published'],
    },
    {
      fields: ['store', 'is_published'],
    },
  ],
  fields: [
    // === Store Reference ===
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
      index: true,
    },

    // === Quantitative Scores ===
    {
      name: 'quantitative_scores',
      type: 'json',
      required: true,
    },

    {
      name: 'quantitative_total',
      type: 'number',
      min: 0,
      max: 100,
      required: true,
    },

    // === Qualitative Analysis ===
    {
      name: 'qualitative_analysis',
      type: 'json',
      required: true,
    },

    {
      name: 'qualitative_total',
      type: 'number',
      min: 0,
      max: 100,
      required: true,
    },

    // === Segment Scores ===
    {
      name: 'segment_scores',
      type: 'json',
      required: true,
      admin: {
        description:
          'Score breakdown by segments: global, female_20s, male_40s, party_group',
      },
    },

    // === Metadata ===
    {
      name: 'meta',
      type: 'json',
      required: true,
      admin: {
        description: 'Data completeness, confidence, notes, model info',
      },
    },

    // === Timestamps ===
    {
      name: 'calculated_at',
      type: 'date',
      required: true,
      index: true,
      admin: {
        description: 'When the popularity analysis was calculated',
      },
    },

    {
      name: 'merged_at',
      type: 'date',
      admin: {
        description: 'When this record was merged into the database',
      },
    },

    {
      name: 'is_published',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: {
        description: 'Whether this analysis is used for rankings',
      },
    },

    {
      name: 'is_used_calc',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: {
        description:
          'calculatePopularityRankings job이 이 레코드를 랭킹 계산에 반영했는지 여부. true이면 다음 job 실행 시 스킵됩니다. AI 파이프라인 재실행 후 재반영이 필요하면 false로 초기화하세요.',
      },
    },
  ],
}

import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreRankings: ExtendCollectType = {
  slug: 'store_rankings',
  labels: COLLECTION_LABELS.store_rankings,
  admin: {
    group: ADMIN_GROUPS.INTELLIGENCE,
    useAsTitle: 'store',
    defaultColumns: [
      'segment',
      'store',
      'rank',
      'score',
      'trend_direction',
      'trend_ratio',
      'calculated_at',
      'tenant_id',
    ],
  },
  indexes: [
    {
      fields: ['segment', 'store'],
      unique: true,
    },
    {
      fields: ['segment', 'rank'],
    },
  ],
  fields: [
    {
      name: 'segment',
      type: 'relationship',
      relationTo: 'ranking_segments',
      required: true,
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'score',
      type: 'number',
      required: true,
    },
    {
      name: 'rank',
      type: 'number',
      required: true,
      min: 1,
    },
    {
      name: 'ai_score',
      type: 'number',
    },
    {
      name: 'user_score',
      type: 'number',
    },
    {
      name: 'ai_weight',
      type: 'number',
      min: 0,
      max: 1,
    },
    {
      name: 'user_weight',
      type: 'number',
      min: 0,
      max: 1,
    },
    {
      name: 'lookback_days',
      type: 'number',
      min: 0,
    },
    {
      name: 'trend_ratio',
      type: 'number',
    },
    {
      name: 'trend_direction',
      type: 'text',
    },
    {
      name: 'trend_consecutive_growth_days',
      type: 'number',
      min: 0,
    },
    {
      name: 'trend_spike_detected',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'trend_recent_7d_avg',
      type: 'number',
    },
    {
      name: 'trend_prev_7d_avg',
      type: 'number',
    },
    {
      name: 'calculated_at',
      type: 'date',
    },
    {
      name: 'meta',
      type: 'json',
      admin: {
        description:
          'AI or batch job that produced this ranking can store a short rationale, score breakdown, and source summary here.',
      },
    },
  ],
}

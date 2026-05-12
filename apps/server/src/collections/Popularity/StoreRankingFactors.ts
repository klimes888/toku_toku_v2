import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreRankingFactors: ExtendCollectType = {
  slug: 'store_ranking_factors',
  labels: COLLECTION_LABELS.store_ranking_factors,
  admin: {
    group: ADMIN_GROUPS.INTELLIGENCE,
    useAsTitle: 'factor',
    defaultColumns: [
      'ranking',
      'factor',
      'score',
      'weight',
      'raw_value',
      'tenant_id',
    ],
  },
  indexes: [
    {
      fields: ['ranking', 'factor'],
      unique: true,
    },
  ],
  fields: [
    {
      name: 'ranking',
      type: 'relationship',
      relationTo: 'store_rankings',
      required: true,
    },
    {
      name: 'factor',
      type: 'relationship',
      relationTo: 'ranking_factors',
      required: true,
    },
    {
      name: 'score',
      type: 'number',
      required: true,
    },
    {
      name: 'weight',
      type: 'number',
    },
    {
      name: 'raw_value',
      type: 'number',
    },
  ],
}

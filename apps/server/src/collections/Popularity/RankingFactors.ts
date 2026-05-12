import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const RankingFactors: ExtendCollectType = {
  slug: 'ranking_factors',
  labels: COLLECTION_LABELS.ranking_factors,
  admin: {
    group: ADMIN_GROUPS.INTELLIGENCE,
    useAsTitle: 'name',
    defaultColumns: ['name', 'is_active', 'tenant_id'],
  },
  indexes: [
    {
      fields: ['tenant_id', 'name'],
      unique: true,
    },
  ],
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'label',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'description',
      type: 'text',
    },
    {
      name: 'is_active',
      type: 'checkbox',
      defaultValue: true,
    },
  ],
}

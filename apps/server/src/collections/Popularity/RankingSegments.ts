import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const RankingSegments: ExtendCollectType = {
  slug: 'ranking_segments',
  labels: COLLECTION_LABELS.ranking_segments,
  admin: {
    group: ADMIN_GROUPS.INTELLIGENCE,
    useAsTitle: 'name',
    defaultColumns: ['name', 'type', 'is_active', 'tenant_id'],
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
      name: 'type',
      type: 'select',
      required: true,
      index: true,
      options: [
        {
          label: 'Gender',
          value: 'gender',
        },
        {
          label: 'Taste',
          value: 'taste',
        },
        {
          label: 'Global',
          value: 'global',
        },
        {
          label: 'Custom',
          value: 'custom',
        },
      ],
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

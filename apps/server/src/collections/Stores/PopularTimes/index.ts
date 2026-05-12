import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const PopularTimes: ExtendCollectType = {
  slug: 'popular-times',
  labels: COLLECTION_LABELS['popular-times'],
  admin: {
    useAsTitle: 'store',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['store', 'tenant_id', 'createdAt', 'updatedAt'],
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'day_of_week',
      type: 'number',
      required: true,
      min: 0,
      max: 6,
    },
    {
      name: 'hour',
      type: 'number',
      required: true,
      min: 0,
      max: 23,
    },
    {
      name: 'occupancy_percent',
      type: 'number',
      required: true,
      min: 0,
      max: 100,
    },
  ],
}

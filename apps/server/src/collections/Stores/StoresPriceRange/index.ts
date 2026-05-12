import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StorePriceRange: ExtendCollectType = {
  slug: 'store_price_range',
  labels: COLLECTION_LABELS.store_price_range,
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'min_price',
    group: ADMIN_GROUPS.STORES,
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'price_level',
      type: 'number',
      required: true,
    },
    {
      name: 'min_price',
      type: 'number',
    },
    {
      name: 'max_price',
      type: 'number',
    },
    {
      name: 'vote',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'order',
      type: 'number',
    },
  ],
}

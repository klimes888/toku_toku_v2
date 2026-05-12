import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreSpecialHours: ExtendCollectType = {
  slug: 'store_special_hours',
  labels: COLLECTION_LABELS.store_special_hours,
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'id',
    group: ADMIN_GROUPS.STORES,
  },
  fields: [
    {
      name: 'day_of_week',
      type: 'number',
    },
    {
      name: 'open_time',
      type: 'date',
    },
    {
      name: 'close_time',
      type: 'date',
    },
    {
      name: 'closed',
      type: 'checkbox',
    },
    {
      name: 'last_order',
      type: 'date',
    },
    {
      name: 'store',
      label: {
        en: 'Store',
        ko: '매장',
      },
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
  ],
}

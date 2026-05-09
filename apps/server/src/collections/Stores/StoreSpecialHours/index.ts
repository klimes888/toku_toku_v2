import { ExtendCollectType } from '@/collections/shared'

export const StoreSpecialHours: ExtendCollectType = {
  slug: 'store_special_hours',
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'id',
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

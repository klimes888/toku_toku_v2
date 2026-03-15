import { ExtendCollectType } from '@/collections/shared'

export const StoreOpeningHours: ExtendCollectType = {
  slug: 'store_opening_hours',
  admin: {
    useAsTitle: 'title',
  },
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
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
    }
  ],
}

import { ExtendCollectType } from '@/collections/shared'

export const StoreOpeningHours: ExtendCollectType = {
  slug: 'store_opening_hours',
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  fields: [
    {
      name: 'day_of_week',
      type: 'select',
      required: true,
      options: [
        { label: 'sunday', value: '0' },
        { label: 'monday', value: '1' },
        { label: 'tuesday', value: '2' },
        { label: 'wednesday', value: '3' },
        { label: 'thursday', value: '4' },
        { label: 'friday', value: '5' },
        { label: 'saturday', value: '6' },
      ]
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
    // {
    //   name: 'store',
    //   label: {
    //     en: 'Store',
    //     ko: '매장',
    //   },
    //   type: 'relationship',
    //   relationTo: 'stores',
    //   required: true,
    // }
  ],
}

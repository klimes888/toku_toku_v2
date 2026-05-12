import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreOpeningHours: ExtendCollectType = {
  slug: 'store_opening_hours',
  labels: COLLECTION_LABELS.store_opening_hours,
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
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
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
        { label: 'holidays', value: '7' },
        { label: 'holidays_before', value: '8' },
        { label: 'holidays_after', value: '9' },
      ],
    },
    {
      name: 'present_title',
      type: 'text',
      required: true,
      defaultValue: '',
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
      type: 'json',
      defaultValue: {
        food: '',
        drink: '',
      },
    },
  ],
}

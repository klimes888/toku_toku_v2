import { createTenantCollection } from '@/collections/shared'

export const PopularTimes = createTenantCollection({
  slug: 'popular-times',
  admin: {
    useAsTitle: 'store',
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
})


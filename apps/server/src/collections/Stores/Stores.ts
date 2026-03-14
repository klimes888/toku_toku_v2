import { createTenantCollection } from '@/collections/shared'

export const Stores = createTenantCollection({
  slug: 'stores',
  admin: {
    useAsTitle: 'name',
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'address',
      type: 'text',
    },
    {
      name: 'category',
      type: 'text',
    },
    {
      name: 'google_place_id',
      type: 'text',
      unique: true,
    },
  ],
})


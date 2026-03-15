import { createTenantCollection } from '@/collections/shared'

export const Stores = createTenantCollection({
  slug: 'stores',
  admin: {
    useAsTitle: 'name',
  },
  fields: [

    {
      name: 'name',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: ''
      }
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

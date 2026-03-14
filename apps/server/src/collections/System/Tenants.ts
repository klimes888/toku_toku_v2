import { createTenantCollection } from '@/collections/shared'

export const Tenants = createTenantCollection({
  slug: 'tenants',
  admin: {
    useAsTitle: 'name',
  },
  bootstrap: true,
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
    },
  ],
})


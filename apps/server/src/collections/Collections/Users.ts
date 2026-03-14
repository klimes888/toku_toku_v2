import { createTenantCollection } from '@/collections/shared'

export const Users = createTenantCollection({
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
  },
  bootstrap: true,
  fields: [

  ],
})


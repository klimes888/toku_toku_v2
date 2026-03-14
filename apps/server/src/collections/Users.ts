import { createTenantCollection } from '@/collections/shared'

export const Users = createTenantCollection({
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
  },
  bootstrap: true,
  fields: [
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor',
      options: [
        {
          label: 'Admin',
          value: 'admin',
        },
        {
          label: 'Editor',
          value: 'editor',
        },
      ],
    },
  ],
})


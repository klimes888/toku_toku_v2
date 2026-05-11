import { ACCESS_GRANT_STATUSES, SCOPED_ROLES } from '@/access/scoped-access'
import { ExtendCollectType } from '@/collections/shared'

export const AccessGrants: ExtendCollectType = {
  slug: 'access_grants',
  admin: {
    useAsTitle: 'role',
    group: 'System',
    groupBy: true,
    defaultColumns: ['user', 'role', 'tenant_id', 'store', 'status'],
  },
  fields: [
    {
      name: 'tenant_id',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      options: SCOPED_ROLES.map((role) => ({
        label: role,
        value: role,
      })),
      index: true,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ACCESS_GRANT_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
      index: true,
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      index: true,
    },
    {
      name: 'note',
      type: 'textarea',
    },
  ],
}

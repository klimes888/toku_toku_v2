import {
  MANAGED_PERMISSION_RESOURCES,
  PERMISSION_SCOPE_SUPPORTS,
} from '@/access/permission-catalog'
import { PERMISSION_ACTIONS } from '@/access/permissions'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { systemAdminAccess } from '@/access/roles'
import { ExtendCollectType } from '@/collections/shared'

export const Permissions: ExtendCollectType = {
  slug: 'permissions',
  labels: COLLECTION_LABELS.permissions,
  admin: {
    useAsTitle: 'key',
    group: ADMIN_GROUPS.ACCESS,
    defaultColumns: ['key', 'resource', 'action', 'scope_support'],
  },
  access: {
    read: systemAdminAccess,
    create: systemAdminAccess,
    update: systemAdminAccess,
    delete: systemAdminAccess,
  },
  fields: [
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'resource',
      type: 'select',
      required: true,
      options: MANAGED_PERMISSION_RESOURCES.map((resource) => ({
        label: resource,
        value: resource,
      })),
      index: true,
    },
    {
      name: 'action',
      type: 'select',
      required: true,
      options: PERMISSION_ACTIONS.map((action) => ({
        label: action,
        value: action,
      })),
      index: true,
    },
    {
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'scope_support',
      type: 'select',
      required: true,
      options: PERMISSION_SCOPE_SUPPORTS.map((scope) => ({
        label: scope,
        value: scope,
      })),
      index: true,
    },
    {
      name: 'is_system_managed',
      type: 'checkbox',
      required: true,
      defaultValue: true,
    },
  ],
}

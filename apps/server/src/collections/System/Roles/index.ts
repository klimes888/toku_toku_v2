import {
  ROLE_AUTHORITY_LEVELS,
  ROLE_SCOPE_TYPES,
  ROLE_STATUSES,
} from '@/access/permission-catalog'
import { systemAdminAccess, systemOperatorAccess } from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { Access } from 'payload'

const authenticatedReadAccess: Access = ({ req }) => Boolean(req.user)

export const Roles: ExtendCollectType = {
  slug: 'roles',
  labels: COLLECTION_LABELS.roles,
  admin: {
    useAsTitle: 'label',
    group: ADMIN_GROUPS.ACCESS,
    defaultColumns: [
      'key',
      'label',
      'scope_type',
      'authority_level',
      'status',
      'is_system_template',
    ],
  },
  access: {
    read: authenticatedReadAccess,
    create: systemAdminAccess,
    update: systemAdminAccess,
    delete: systemOperatorAccess,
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
      name: 'label',
      type: 'text',
      required: true,
    },
    {
      name: 'scope_type',
      type: 'select',
      required: true,
      options: ROLE_SCOPE_TYPES.map((scope) => ({
        label: scope,
        value: scope,
      })),
      index: true,
    },
    {
      name: 'authority_level',
      type: 'select',
      required: true,
      options: ROLE_AUTHORITY_LEVELS.map((level) => ({
        label: level,
        value: level,
      })),
      index: true,
    },
    {
      name: 'permissions',
      type: 'relationship',
      relationTo: 'permissions',
      hasMany: true,
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ROLE_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
      index: true,
    },
    {
      name: 'is_system_template',
      type: 'checkbox',
      required: true,
      defaultValue: false,
    },
    {
      name: 'note',
      type: 'textarea',
    },
  ],
}

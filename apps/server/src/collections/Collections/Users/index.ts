import { ExtendCollectType } from '@/collections/shared'
import {
  ACCOUNT_STATUSES,
  ACCOUNT_TYPE,
  GLOBAL_ROLES,
  MEMBERSHIP_LEVELS,
} from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Users: ExtendCollectType = {
  slug: 'users',
  labels: COLLECTION_LABELS.users,
  admin: {
    useAsTitle: 'email',
    group: ADMIN_GROUPS.ACCESS,
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 7,
    lockTime: 15 * 60 * 1000, // 30 minutes
    maxLoginAttempts: 5, // 5 attempts
    cookies: {
      sameSite: 'Lax',
      domain: undefined,
      secure: process.env.NODE_ENV === 'production',
    },
    loginWithUsername: {
      allowEmailLogin: false,
      requireEmail: false,
      requireUsername: true,
    },
    useAPIKey: false,
  },
  bootstrap: true,
  fields: [
    {
      name: 'global_roles',
      type: 'select',
      hasMany: true,
      defaultValue: [],
      options: GLOBAL_ROLES.map((role) => ({
        label: role,
        value: role,
      })),
      admin: {
        position: 'sidebar',
      },
    },
    {
      //
      name: 'account_type',
      type: 'select',
      defaultValue: 'consumer',
      required: true,
      options: ACCOUNT_TYPE.map((role) => ({
        label: role,
        value: role,
      })),
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'account_status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ACCOUNT_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'membership_level',
      type: 'select',
      required: true,
      defaultValue: 'member',
      options: MEMBERSHIP_LEVELS.map((level) => ({
        label: level,
        value: level,
      })),
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'access_grants',
      type: 'join',
      collection: 'access_grants',
      on: 'user',
      admin: {
        defaultColumns: ['role', 'tenant_id', 'store', 'status'],
      },
    },
  ],
}

import {
  tenantBootstrapAccess,
  tenantCreateAccess,
  tenantReadAccess,
  syncTenantField,
} from '@/access/tenant-access'
import type { CollectionConfig, Field } from 'payload'

export const tenantIdField: Field = {
  name: 'tenant_id',
  type: 'text',
  required: true,
  index: true,
  admin: {
    position: 'sidebar',
    description: 'Tenant ownership boundary for this document.',
  },
  hooks: {
    beforeValidate: [syncTenantField],
  },
}

export function createTenantCollection(
  config: Omit<CollectionConfig, 'access'> & {
    bootstrap?: boolean
  },
): CollectionConfig {
  const { bootstrap = false, fields, ...rest } = config

  return {
    ...rest,
    access: {
      read: tenantReadAccess,
      update: tenantReadAccess,
      delete: tenantReadAccess,
      create: bootstrap ? tenantBootstrapAccess : tenantCreateAccess,
    },
    fields: [tenantIdField, ...fields],
  }
}


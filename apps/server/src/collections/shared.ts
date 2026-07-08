import {
  tenantBootstrapAccess,
  tenantCreateAccess,
  tenantReadAccess,
  syncTenantField,
} from '@/access/tenant-access'
import { withCollectionPolicyAccess } from '@/access/policy-helpers'
import type { Access, CollectionConfig, Field } from 'payload'
import { shouldApplyTenantWrapper } from './collection-policy-registry'

export type ExtendCollectType = CollectionConfig & {
  bootstrap?: boolean
  tenantWrapper?: 'apply' | 'exclude'
}
export {
  collectionPolicyRegistry,
  getCollectionPolicy,
  isPublicReadCandidate,
  isSensitiveCollection,
  registeredCollectionSlugs,
  shouldApplyTenantWrapper,
  type CollectionPolicy,
  type CollectionPublicReadIntent,
  type CollectionSensitivity,
  type CollectionTenantScope,
  type FieldRestrictionNeed,
  type PermissionPolicyNeed,
  type RegisteredCollectionSlug,
  type TenantWrapperExclusionReason,
  type TenantWrapperMode,
} from './collection-policy-registry'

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

function hasFieldName(fields: Field[], name: string): boolean {
  return fields.some((field) => 'name' in field && field.name === name)
}

function ensureTenantFieldSync(field: Field): Field {
  if (!('name' in field) || field.name !== 'tenant_id') {
    return field
  }

  const tenantField = field as Field & {
    hooks?: {
      beforeValidate?: (typeof syncTenantField)[]
    }
  }
  const beforeValidate = tenantField.hooks?.beforeValidate ?? []
  const hasSyncHook = beforeValidate.includes(syncTenantField)

  return {
    ...tenantField,
    hooks: {
      ...tenantField.hooks,
      beforeValidate: hasSyncHook
        ? beforeValidate
        : [...beforeValidate, syncTenantField],
    },
  } as Field
}

// Internal helper for wrapper composition.
// Semantics are AND-oriented:
// - any false denies
// - object + object => { and: [...] }
// - object + true => object
// - true + object => object
export function composeAccess(base?: Access, extra?: Access): Access {
  return async (args) => {
    const baseResult = base ? await base(args) : true
    const extraResult = extra ? await extra(args) : true

    if (baseResult === false || extraResult === false) {
      return false
    }

    if (typeof baseResult === 'object' && typeof extraResult === 'object') {
      return {
        and: [baseResult, extraResult],
      }
    }

    if (typeof baseResult === 'object') {
      return baseResult
    }

    if (typeof extraResult === 'object') {
      return extraResult
    }

    return baseResult && extraResult
  }
}

function applyTenantFieldPolicy(fields: Field[]): Field[] {
  return hasFieldName(fields, 'tenant_id')
    ? fields.map((field) => ensureTenantFieldSync(field))
    : [tenantIdField, ...fields]
}

function applyTenantAccessPolicy(
  access: NonNullable<ExtendCollectType['access']>,
  bootstrap: boolean,
): NonNullable<CollectionConfig['access']> {
  return {
    read: composeAccess(tenantReadAccess, access.read),
    update: composeAccess(tenantReadAccess, access.update),
    delete: composeAccess(tenantReadAccess, access.delete),
    create: composeAccess(
      bootstrap ? tenantBootstrapAccess : tenantCreateAccess,
      access.create,
    ),
  }
}

function applyCollectionWrapperSkeletons(
  config: CollectionConfig,
): CollectionConfig {
  return withCollectionPolicyAccess(config)
}

export function createTenantCollection(
  config: ExtendCollectType,
): CollectionConfig {
  const {
    bootstrap = false,
    fields,
    access = {},
    tenantWrapper,
    ...rest
  } = config

  const shouldWrap =
    tenantWrapper != null
      ? tenantWrapper === 'apply'
      : shouldApplyTenantWrapper(config.slug)

  if (!shouldWrap) {
    return applyCollectionWrapperSkeletons({
      ...rest,
      access,
      fields,
    })
  }

  return applyCollectionWrapperSkeletons({
    ...rest,
    access: applyTenantAccessPolicy(access, bootstrap),
    // bootstrap currently uses a separate branch, but tenantBootstrapAccess and
    // tenantCreateAccess have identical runtime behavior today.
    fields: applyTenantFieldPolicy(fields),
  })
}

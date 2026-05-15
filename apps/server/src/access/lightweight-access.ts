import type { Access, Where } from 'payload'
import { isSystemAdmin } from './roles'
import {
  buildStoreWhere,
  getGrantedStoreIds,
  getGrantedTenantIdsForPermissionAnyScope,
  getStoreIdsForTenantIds,
} from './scoped-access'
import { traceAccessStep } from './access-trace'
import { resolveTenantDocId } from './tenant-access'
import type { PermissionAction, PermissionResource } from './permissions'

type AccessReq = Parameters<Access>[0]['req']

async function resolveTenantDocIdsFromKeys(
  req: AccessReq,
  tenantKeys: string[],
): Promise<Array<string | number>> {
  if (tenantKeys.length === 0) {
    return []
  }

  return (
    await Promise.all(
      tenantKeys.map((tenantKey) => resolveTenantDocId(req, tenantKey)),
    )
  ).filter(
    (tenantId): tenantId is string | number =>
      typeof tenantId === 'string' || typeof tenantId === 'number',
  )
}

export async function canOpenCreatePageForPermission(
  req: AccessReq,
  resource: PermissionResource,
): Promise<boolean> {
  return traceAccessStep({
    req,
    stage: `lightweight-access.${resource}.create-page`,
    run: async () => {
      if (isSystemAdmin(req)) {
        return true
      }

      const tenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
        req,
        resource,
        'create',
      )
      if (tenantKeys.length > 0) {
        return true
      }

      const storeIds = await getGrantedStoreIds(req, resource, 'create')
      return storeIds.length > 0
    },
  })
}

export async function getManagedTenantFilterWhere(args: {
  req: AccessReq
  resource: PermissionResource
  action?: PermissionAction
}): Promise<true | Where> {
  const { req, resource, action = 'create' } = args

  return traceAccessStep({
    req,
    stage: `lightweight-access.${resource}.tenant-filter`,
    run: async () => {
      if (isSystemAdmin(req)) {
        return true
      }

      const tenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
        req,
        resource,
        action,
      )
      const tenantDocIds = await resolveTenantDocIdsFromKeys(req, tenantKeys)

      return {
        id: {
          in: tenantDocIds,
        },
      }
    },
  })
}

export async function getManagedStoreFilterWhere(args: {
  req: AccessReq
  resource: PermissionResource
  action?: PermissionAction
}): Promise<true | Where | false> {
  const { req, resource, action = 'create' } = args

  return traceAccessStep({
    req,
    stage: `lightweight-access.${resource}.store-filter`,
    run: async () => {
      if (isSystemAdmin(req)) {
        return true
      }

      const tenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
        req,
        resource,
        action,
      )
      const tenantStoreIds = await getStoreIdsForTenantIds(req, tenantKeys)
      const grantedStoreIds = await getGrantedStoreIds(req, resource, action)

      return buildStoreWhere('stores', [
        ...new Set([...tenantStoreIds, ...grantedStoreIds]),
      ])
    },
  })
}

export async function getManagedRoleFilterWhereForAccessGrant(
  req: AccessReq,
): Promise<true | Where> {
  return traceAccessStep({
    req,
    stage: 'lightweight-access.access_grants.role-filter',
    run: async () => {
      if (isSystemAdmin(req)) {
        return true
      }

      const tenantKeys = await getGrantedTenantIdsForPermissionAnyScope(
        req,
        'roles',
        'read',
      )
      const tenantDocIds = await resolveTenantDocIdsFromKeys(req, tenantKeys)

      if (tenantDocIds.length === 0) {
        return {
          is_system_template: {
            equals: true,
          },
        } as Where
      }

      return {
        or: [
          {
            is_system_template: {
              equals: true,
            },
          },
          {
            tenant: {
              in: tenantDocIds,
            },
          },
        ],
      } as Where
    },
  })
}

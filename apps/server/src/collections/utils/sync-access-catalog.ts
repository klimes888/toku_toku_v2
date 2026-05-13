import {
  buildManagedPermissionDefinitions,
  DEFAULT_ROLE_DEFINITIONS,
} from '@/access/permission-catalog'
import type { Payload } from 'payload'

export async function syncPermissions(payload: Payload) {
  const existing = await payload.find({
    collection: 'permissions',
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
  })

  const byKey = new Map(existing.docs.map((doc) => [String(doc.key), doc]))

  for (const definition of buildManagedPermissionDefinitions()) {
    const current = byKey.get(definition.key)

    if (!current) {
      await payload.create({
        collection: 'permissions',
        context: {
          syncAccessCatalog: true,
        },
        data: {
          ...definition,
          is_system_managed: true,
        },
        draft: false,
        overrideAccess: true,
      })
      continue
    }

    await payload.update({
      collection: 'permissions',
      id: current.id,
      context: {
        syncAccessCatalog: true,
      },
      data: {
        resource: definition.resource,
        action: definition.action,
        label: definition.label,
        scope_support: definition.scope_support,
        is_system_managed: true,
      },
      overrideAccess: true,
    })
  }
}

export async function syncRoles(payload: Payload) {
  const permissions = await payload.find({
    collection: 'permissions',
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
  })

  const permissionIdByKey = new Map(
    permissions.docs.map((doc) => [String(doc.key), doc.id]),
  )

  const existingRoles = await payload.find({
    collection: 'roles',
    depth: 0,
    limit: 200,
    overrideAccess: true,
    pagination: false,
  })

  const roleByKey = new Map(
    existingRoles.docs
      .filter((doc) => doc.is_system_template === true)
      .map((doc) => [String(doc.key), doc]),
  )

  for (const definition of DEFAULT_ROLE_DEFINITIONS) {
    const permissionIds = definition.permissions
      .map((permission) => permissionIdByKey.get(permission))
      .filter((id): id is number => typeof id === 'number')

    const current = roleByKey.get(definition.key)

    const data = {
      key: definition.key,
      label: definition.label,
      scope_type: definition.scope_type,
      authority_level: definition.authority_level,
      rank: definition.rank,
      status: definition.status,
      is_system_template: definition.is_system_template,
      tenant: null,
      permissions: permissionIds,
    }

    if (!current) {
      await payload.create({
        collection: 'roles',
        context: {
          syncAccessCatalog: true,
        },
        data,
        draft: false,
        overrideAccess: true,
      })
      continue
    }

    await payload.update({
      collection: 'roles',
      id: current.id,
      context: {
        syncAccessCatalog: true,
      },
      data,
      overrideAccess: true,
    })
  }
}

export async function syncAccessCatalog(payload: Payload) {
  await syncPermissions(payload)
  await syncRoles(payload)
}

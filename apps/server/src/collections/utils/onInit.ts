import {
  buildManagedPermissionDefinitions,
  DEFAULT_ROLE_DEFINITIONS,
} from '@/access/permission-catalog'
import { Payload } from 'payload'

const SUPER_ADMIN_TENANT_ID = 'system'
const SUPER_ADMIN_USERNAME = 'super-admin'
const SUPER_ADMIN_PASSWORD = 'password'

async function syncPermissions(payload: Payload) {
  const existing = await payload.find({
    collection: 'permissions',
    depth: 0,
    limit: 500,
    overrideAccess: true,
    pagination: false,
  })

  const byKey = new Map(
    existing.docs.map((doc) => [String(doc.key), doc]),
  )

  for (const definition of buildManagedPermissionDefinitions()) {
    const current = byKey.get(definition.key)

    if (!current) {
      await payload.create({
        collection: 'permissions',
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

async function syncRoles(payload: Payload) {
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
      status: definition.status,
      is_system_template: definition.is_system_template,
      tenant: null,
      permissions: permissionIds,
    }

    if (!current) {
      await payload.create({
        collection: 'roles',
        data,
        draft: false,
        overrideAccess: true,
      })
      continue
    }

    await payload.update({
      collection: 'roles',
      id: current.id,
      data,
      overrideAccess: true,
    })
  }
}

export default async function onInit(payload: Payload) {
  const existingTenant = await payload.find({
    collection: 'tenants',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      tenant_id: {
        equals: SUPER_ADMIN_TENANT_ID,
      },
    },
  })

  if (existingTenant.docs.length === 0) {
    await payload.create({
      collection: 'tenants',
      data: {
        tenant_id: SUPER_ADMIN_TENANT_ID,
        slug: SUPER_ADMIN_TENANT_ID,
        present_title: SUPER_ADMIN_TENANT_ID,
      },
      draft: false,
      overrideAccess: true,
    })
  }

  const existingSuperAdmin = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      username: {
        equals: SUPER_ADMIN_USERNAME,
      },
    },
  })

  if (existingSuperAdmin.docs.length === 0) {
    await payload.create({
      collection: 'users',
      data: {
        username: SUPER_ADMIN_USERNAME,
        password: SUPER_ADMIN_PASSWORD,
        account_type: 'system',
        global_roles: ['system_owner'],
        account_status: 'active',
        membership_level: 'premium',
      },
      draft: false,
      overrideAccess: true,
    })

    payload.logger.info(
      `Seeded initial super admin: username=${SUPER_ADMIN_USERNAME}, password=${SUPER_ADMIN_PASSWORD}`,
    )
  }

  await syncPermissions(payload)
  await syncRoles(payload)
}

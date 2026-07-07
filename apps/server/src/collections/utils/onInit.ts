import { syncAccessCatalog } from './sync-access-catalog'
import { Payload } from 'payload'

const SUPER_ADMIN_TENANT_ID = 'system'
const SUPER_ADMIN_USERNAME = 'super-admin'
const SUPER_ADMIN_PASSWORD = 'password'
const AI_WORKER_USERNAME = process.env.AI_WORKER_USERNAME?.trim() || 'ai-worker'
const AI_WORKER_PASSWORD =
  process.env.AI_WORKER_PASSWORD?.trim() || 'ai-worker-password'
const AI_WORKER_API_KEY =
  process.env.AI_WORKER_API_KEY?.trim() || 'ai-worker-local-dev-key'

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

  const existingAIWorker = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      username: {
        equals: AI_WORKER_USERNAME,
      },
    },
  })

  if (existingAIWorker.docs.length === 0) {
    await payload.create({
      collection: 'users',
      data: {
        username: AI_WORKER_USERNAME,
        password: AI_WORKER_PASSWORD,
        account_type: 'system',
        global_roles: ['system_operator'],
        account_status: 'active',
        membership_level: 'premium',
        email_verified: true,
        enableAPIKey: true,
        apiKey: AI_WORKER_API_KEY,
      },
      draft: false,
      overrideAccess: true,
    })

    payload.logger.info(
      `Seeded AI worker user: username=${AI_WORKER_USERNAME}, global_roles=system_operator, apiKey=configured`,
    )
  } else {
    const existing = existingAIWorker.docs[0] as {
      id: number | string
      account_status?: string | null
      account_type?: string | null
      apiKey?: string | null
      email_verified?: boolean | null
      enableAPIKey?: boolean | null
      global_roles?: string[] | null
      membership_level?: string | null
    }

    const nextRoles = Array.from(
      new Set([...(existing.global_roles ?? []), 'system_operator']),
    )

    await payload.update({
      collection: 'users',
      id: existing.id,
      data: {
        account_type: 'system',
        global_roles: nextRoles as ('system_operator' | 'system_admin' | 'system_owner')[],
        account_status: 'active',
        membership_level: 'premium',
        email_verified: true,
        enableAPIKey: true,
        apiKey: AI_WORKER_API_KEY,
      },
      depth: 0,
      draft: false,
      overrideAccess: true,
    })
  }

  await syncAccessCatalog(payload)
}

import type { Payload, PayloadRequest } from 'payload'
import { SYSTEM_TENANT_ID } from './tenant-keys'
import { syncAccessCatalog } from '@/collections/utils/sync-access-catalog'

const USERS_COLLECTION = 'users'
const PROFILES_COLLECTION = 'profiles'
const STAFF_PROFILES_COLLECTION = 'staff-profiles'
const TENANTS_COLLECTION = 'tenants'
const ROLES_COLLECTION = 'roles'
const ACCESS_GRANTS_COLLECTION = 'access_grants'
const DEFAULT_PASSWORD = 'password'
const STAFF_ROLE_KEYS = [
  'tenant_owner',
  'tenant_admin',
  'tenant_manager',
  'tenant_viewer',
] as const
const SYSTEM_USERS = [
  {
    account_type: 'system' as const,
    global_roles: ['system_admin'] as const,
    membership_level: 'premium' as const,
    requestedId: 'system-1',
    username: 'system-1',
  },
  {
    account_type: 'system' as const,
    global_roles: ['system_operator'] as const,
    membership_level: 'premium' as const,
    requestedId: 'system-2',
    username: 'system-2',
  },
] as const
const STAFF_COUNT = 48
const CONSUMER_COUNT = 52

type RoleKey = (typeof STAFF_ROLE_KEYS)[number]
type SystemSeed = {
  account_type: 'system'
  global_roles: Array<'system_admin' | 'system_operator'>
  membership_level: 'premium'
  requestedId: string
  username: string
}

type ExistingUserDoc = {
  id: number
  username: string
}

type ExistingProfileDoc = {
  id: number
  user: number | { id?: number | null } | null
}

type ExistingStaffProfileDoc = {
  id: number
  approval?: string | null
  user: number | { id?: number | null } | null
}

type ExistingTenantDoc = {
  id: number
  tenant_id: string
}

type ExistingRoleDoc = {
  id: number
  key: string
}

type ExistingGrantDoc = {
  id: number
  role?: number | { id?: number; key?: string | null } | null
  status?: 'active' | 'invited' | 'disabled' | null
  tenant?: number | { id?: number; tenant_id?: string | null } | null
  user?: number | { id?: number } | null
}

type StaffSeed = {
  account_type: 'staff'
  membership_level: 'verified'
  requestedId: string
  roleKey: RoleKey
  username: string
}

type ConsumerSeed = {
  account_type: 'consumer'
  membership_level: 'member'
  requestedId: string
  username: string
}

type SeedUser = SystemSeed | StaffSeed | ConsumerSeed

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(value: string): number {
  let hash = 2166136261
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function pickOne<T>(rng: () => number, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)] as T
}

function randomInt(rng: () => number, min: number, max: number) {
  return Math.floor(rng() * (max - min + 1)) + min
}

function buildProfileData(args: { userId: number; username: string }) {
  const rng = mulberry32(hashSeed(args.username))
  const nicknamePrefixes = [
    'tokutoku',
    'izakaya',
    'bar',
    'yakitori',
    'sake',
    'highball',
    'shochu',
    'umami',
    'night',
    'local',
  ] as const
  const occupations = ['office', 'student', 'search'] as const
  const genders = ['male', 'female', 'other'] as const
  const countries = ['kr', 'jp', 'ch', 'etc'] as const
  const languages = ['ko', 'ja', 'en'] as const
  const relationshipStatuses = [
    'single',
    'in_relationship',
    'married',
    'unknown',
  ] as const
  const visibilities = ['public', 'private'] as const

  const nickname = `${pickOne(rng, nicknamePrefixes)}_${randomInt(rng, 1000, 9999)}`

  return {
    user: args.userId,
    nickname,
    occupation: pickOne(rng, occupations),
    gender: pickOne(rng, genders),
    age: randomInt(rng, 18, 49),
    country: pickOne(rng, countries),
    languagePreference: pickOne(rng, languages),
    relationshipStatus: pickOne(rng, relationshipStatuses),
    visibility: pickOne(rng, visibilities),
    lastActiveAt: new Date(Date.now() - randomInt(rng, 0, 1000 * 60 * 60 * 24 * 60)).toISOString(),
  }
}

function buildStaffSeeds(): StaffSeed[] {
  return Array.from({ length: STAFF_COUNT }, (_, index) => {
    const number = index + 1
    const roleKey =
      STAFF_ROLE_KEYS[index % STAFF_ROLE_KEYS.length] ?? STAFF_ROLE_KEYS[0]
    const requestedId = `staff-${number}-${roleKey}`

    return {
      account_type: 'staff',
      membership_level: 'verified',
      requestedId,
      roleKey,
      username: requestedId,
    }
  })
}

function buildConsumerSeeds(): ConsumerSeed[] {
  return Array.from({ length: CONSUMER_COUNT }, (_, index) => {
    const number = index + 1
    const requestedId = `consumer-${number}`

    return {
      account_type: 'consumer',
      membership_level: 'member',
      requestedId,
      username: requestedId,
    }
  })
}

function getUserIds(value: ExistingGrantDoc['user']): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (value && typeof value === 'object' && typeof value.id === 'number') {
    return value.id
  }

  return null
}

function getRoleId(value: ExistingGrantDoc['role']): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (value && typeof value === 'object' && typeof value.id === 'number') {
    return value.id
  }

  return null
}

function getTenantDocId(value: ExistingGrantDoc['tenant']): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (value && typeof value === 'object' && typeof value.id === 'number') {
    return value.id
  }

  return null
}

async function loadAssignableTenants(
  payload: Payload,
): Promise<Map<string, ExistingTenantDoc>> {
  const existing = await payload.find({
    collection: TENANTS_COLLECTION,
    depth: 0,
    limit: 50000,
    overrideAccess: true,
    pagination: false,
    where: {
      tenant_id: {
        not_equals: SYSTEM_TENANT_ID,
      },
    },
  })

  return new Map<string, ExistingTenantDoc>(
    existing.docs
      .map((doc) => ({
        id: Number(doc.id),
        tenant_id: String(doc.tenant_id),
      }))
      .map((doc) => [doc.tenant_id, doc]),
  )
}

async function loadRoleMap(
  payload: Payload,
): Promise<Map<string, ExistingRoleDoc>> {
  const roles = await payload.find({
    collection: ROLES_COLLECTION,
    depth: 0,
    limit: 50,
    overrideAccess: true,
    pagination: false,
    where: {
      and: [
        {
          key: {
            in: [...STAFF_ROLE_KEYS],
          },
        },
        {
          is_system_template: {
            equals: true,
          },
        },
      ],
    },
  })

  return new Map(
    roles.docs
      .map((doc) => ({
        id: Number(doc.id),
        key: String(doc.key),
      }))
      .map((doc) => [doc.key, doc]),
  )
}

async function upsertUsers(
  payload: Payload,
  req: PayloadRequest,
  users: SeedUser[],
): Promise<Map<string, ExistingUserDoc>> {
  const usernames = users.map((user) => user.username)
  const existing = await payload.find({
    collection: USERS_COLLECTION,
    depth: 0,
    limit: usernames.length + 10,
    overrideAccess: true,
    pagination: false,
    where: {
      username: {
        in: usernames,
      },
    },
  })

  const userByUsername = new Map<string, ExistingUserDoc>(
    existing.docs
      .map((doc) => ({
        id: Number(doc.id),
        username: String(doc.username),
      }))
      .map((doc) => [doc.username, doc]),
  )

  for (const user of users) {
    const current = userByUsername.get(user.username)
    const data = {
      username: user.username,
      email: `${user.username}@example.com`,
      password: DEFAULT_PASSWORD,
      account_type: user.account_type,
      global_roles: 'global_roles' in user ? [...user.global_roles] : [],
      account_status: 'active' as const,
      membership_level: user.membership_level,
    }

    if (current) {
      await payload.update({
        collection: USERS_COLLECTION,
        id: current.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      continue
    }

    const created = await payload.create({
      collection: USERS_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })

    userByUsername.set(user.username, {
      id: Number(created.id),
      username: user.username,
    })
  }

  return userByUsername
}

function getUserDocId(value: ExistingProfileDoc['user']): number | null {
  if (typeof value === 'number') {
    return value
  }

  if (value && typeof value === 'object' && typeof value.id === 'number') {
    return value.id
  }

  return null
}

async function upsertProfiles(args: {
  payload: Payload
  req: PayloadRequest
  userByUsername: Map<string, ExistingUserDoc>
}) {
  const { payload, req, userByUsername } = args
  const users = [...userByUsername.values()]
  const userIds = users.map((user) => user.id)

  const existing = await payload.find({
    collection: PROFILES_COLLECTION,
    depth: 0,
    limit: userIds.length + 10,
    overrideAccess: true,
    pagination: false,
    where: {
      user: {
        in: userIds,
      },
    },
  })

  const profileByUserId = new Map<number, ExistingProfileDoc>()
  for (const doc of existing.docs as unknown as ExistingProfileDoc[]) {
    const userId = getUserDocId(doc.user)
    if (userId == null) continue
    profileByUserId.set(userId, {
      id: Number(doc.id),
      user: doc.user,
    })
  }

  let created = 0
  let updated = 0

  for (const user of users) {
    const current = profileByUserId.get(user.id)
    const data = buildProfileData({ userId: user.id, username: user.username })

    if (current) {
      await payload.update({
        collection: PROFILES_COLLECTION,
        id: current.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      updated += 1
      continue
    }

    await payload.create({
      collection: PROFILES_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })
    created += 1
  }

  return { created, updated }
}

function buildStaffProfileData(args: {
  userId: number
  username: string
  tenantDocId: number
}) {
  const rng = mulberry32(hashSeed(`staff:${args.username}`))
  const firstNames = [
    'Haruto',
    'Yuna',
    'Minjun',
    'Sora',
    'Hina',
    'Jisoo',
    'Ren',
    'Aoi',
    'Riku',
    'Mina',
  ] as const
  const lastNames = [
    'Sato',
    'Suzuki',
    'Takahashi',
    'Tanaka',
    'Watanabe',
    'Ito',
    'Yamamoto',
    'Nakamura',
    'Kobayashi',
    'Kato',
  ] as const

  const fullName = `${pickOne(rng, lastNames)} ${pickOne(rng, firstNames)}`

  return {
    approval: 'approved' as const,
    user: args.userId,
    tenant: args.tenantDocId,
    full_name: fullName,
    employment_status: 'active' as const,
    note: `Seeded staff profile for username=${args.username}`,
  }
}

async function upsertApprovedStaffProfiles(args: {
  payload: Payload
  req: PayloadRequest
  staffSeeds: StaffSeed[]
  tenantById: Map<string, ExistingTenantDoc>
  userByUsername: Map<string, ExistingUserDoc>
}) {
  const { payload, req, staffSeeds, tenantById, userByUsername } = args

  const staffUsers = staffSeeds
    .map((seed) => userByUsername.get(seed.username))
    .filter((user): user is ExistingUserDoc => Boolean(user))

  const staffUserIds = staffUsers.map((user) => user.id)
  if (staffUserIds.length === 0) {
    return { created: 0, updated: 0 }
  }

  const existing = await payload.find({
    collection: STAFF_PROFILES_COLLECTION,
    depth: 0,
    limit: staffUserIds.length + 10,
    overrideAccess: true,
    pagination: false,
    where: {
      user: {
        in: staffUserIds,
      },
    },
  })

  const staffProfileByUserId = new Map<number, ExistingStaffProfileDoc>()
  for (const doc of existing.docs as unknown as ExistingStaffProfileDoc[]) {
    const userId = getUserDocId(doc.user)
    if (userId == null) continue
    staffProfileByUserId.set(userId, {
      id: Number(doc.id),
      approval: typeof doc.approval === 'string' ? doc.approval : null,
      user: doc.user,
    })
  }

  let created = 0
  let updated = 0
  const tenantIds = [...tenantById.keys()].sort()

  if (tenantIds.length === 0) {
    throw new Error('No assignable store tenants found for staff profile seeding.')
  }

  for (const staff of staffSeeds) {
    const user = userByUsername.get(staff.username)
    if (!user) continue

    const tenantId = pickStaffTenantId(staff.username, tenantIds)
    const tenant = tenantById.get(tenantId)
    if (!tenant) {
      throw new Error(`Missing tenant document for tenant_id=${tenantId}`)
    }

    const current = staffProfileByUserId.get(user.id)
    const data = buildStaffProfileData({
      tenantDocId: tenant.id,
      userId: user.id,
      username: user.username,
    })

    if (current) {
      await payload.update({
        collection: STAFF_PROFILES_COLLECTION,
        id: current.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      updated += 1
      continue
    }

    await payload.create({
      collection: STAFF_PROFILES_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })
    created += 1
  }

  return { created, updated }
}

async function syncStaffAccessGrants(args: {
  payload: Payload
  req: PayloadRequest
  roleByKey: Map<string, ExistingRoleDoc>
  staffSeeds: StaffSeed[]
  userByUsername: Map<string, ExistingUserDoc>
  tenantById: Map<string, ExistingTenantDoc>
}) {
  const { payload, req, roleByKey, staffSeeds, userByUsername, tenantById } = args
  const userIds = staffSeeds
    .map((seed) => userByUsername.get(seed.username)?.id ?? null)
    .filter((id): id is number => typeof id === 'number')

  const existing = await payload.find({
    collection: ACCESS_GRANTS_COLLECTION,
    depth: 0,
    limit: Math.max(200, userIds.length * 4),
    overrideAccess: true,
    pagination: false,
    where: {
      user: {
        in: userIds,
      },
    },
  })

  const grantKeyToDoc = new Map<string, ExistingGrantDoc>()

  for (const doc of existing.docs) {
    const userId = getUserIds(doc.user)
    const roleId = getRoleId(doc.role)
    const tenantDocId = getTenantDocId(doc.tenant)

    if (userId == null || roleId == null || tenantDocId == null) {
      continue
    }

    grantKeyToDoc.set(`${userId}:${tenantDocId}:${roleId}`, {
      id: Number(doc.id),
      role: doc.role as ExistingGrantDoc['role'],
      status: doc.status as ExistingGrantDoc['status'],
      tenant: doc.tenant as ExistingGrantDoc['tenant'],
      user: doc.user as ExistingGrantDoc['user'],
    })
  }

  let created = 0
  let updated = 0
  const tenantIds = [...tenantById.keys()].sort()

  if (tenantIds.length === 0) {
    throw new Error('No assignable store tenants found for staff access grant seeding.')
  }

  for (const staff of staffSeeds) {
    const user = userByUsername.get(staff.username)
    const role = roleByKey.get(staff.roleKey)

    if (!user) {
      throw new Error(`Missing seeded user for username=${staff.username}`)
    }

    if (!role) {
      throw new Error(`Missing role document for key=${staff.roleKey}`)
    }

    const tenantId = pickStaffTenantId(staff.username, tenantIds)
    const tenant = tenantById.get(tenantId)
    if (!tenant) {
      throw new Error(`Missing tenant document for tenant_id=${tenantId}`)
    }

    const existingGrant = grantKeyToDoc.get(
      `${user.id}:${tenant.id}:${role.id}`,
    )
    const data = {
      tenant: tenant.id,
      user: user.id,
      role: role.id,
      status: 'active' as const,
      note: `Seeded staff grant for requested-id=${staff.requestedId}`,
    }

    if (existingGrant) {
      await payload.update({
        collection: ACCESS_GRANTS_COLLECTION,
        id: existingGrant.id,
        data,
        depth: 0,
        overrideAccess: true,
        req,
      })
      updated += 1
      continue
    }

    await payload.create({
      collection: ACCESS_GRANTS_COLLECTION,
      data,
      draft: false,
      depth: 0,
      overrideAccess: true,
      req,
    })
    created += 1
  }

  return { created, updated }
}

export const seedUsers = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  await syncAccessCatalog(payload)

  const staffSeeds = buildStaffSeeds()
  const consumerSeeds = buildConsumerSeeds()
  const systemSeeds: SystemSeed[] = SYSTEM_USERS.map((user) => ({
    account_type: 'system',
    global_roles: [...user.global_roles],
    membership_level: 'premium',
    requestedId: user.requestedId,
    username: user.username,
  }))
  const allUsers: SeedUser[] = [...systemSeeds, ...staffSeeds, ...consumerSeeds]

  const tenantById = await loadAssignableTenants(payload)
  const roleByKey = await loadRoleMap(payload)
  const userByUsername = await upsertUsers(payload, req, allUsers)
  const profiles = await upsertProfiles({ payload, req, userByUsername })
  const staffProfiles = await upsertApprovedStaffProfiles({
    payload,
    req,
    staffSeeds,
    tenantById,
    userByUsername,
  })
  const grants = await syncStaffAccessGrants({
    payload,
    req,
    roleByKey,
    staffSeeds,
    userByUsername,
    tenantById,
  })

  payload.logger.info({
    collection: USERS_COLLECTION,
    note: 'Requested string IDs cannot be applied because users.id is numeric in schema; usernames mirror requested IDs instead.',
    password: DEFAULT_PASSWORD,
    seededConsumers: consumerSeeds.length,
    seededStaff: staffSeeds.length,
    seededSystemUsers: systemSeeds.length,
    seededTenants: tenantById.size,
    updatedAccessGrants: grants.updated,
    seededProfiles: profiles.created,
    updatedProfiles: profiles.updated,
    seededStaffProfiles: staffProfiles.created,
    updatedStaffProfiles: staffProfiles.updated,
  })

  return {
    collection: USERS_COLLECTION,
    access_grants: grants,
    password: DEFAULT_PASSWORD,
    requested_id_strategy: 'stored-in-username',
    profiles,
    staffProfiles,
    seededConsumers: consumerSeeds.length,
    seededStaff: staffSeeds.length,
    seededSystemUsers: systemSeeds.length,
    seededTenants: tenantById.size,
    totalUsers: allUsers.length,
  }
}

function pickStaffTenantId(username: string, tenantIds: string[]): string {
  const tenantId = tenantIds[hashSeed(username) % tenantIds.length]

  if (!tenantId) {
    throw new Error(`No tenant available for username=${username}`)
  }

  return tenantId
}

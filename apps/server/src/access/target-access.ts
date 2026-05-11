import { tenantWhere } from '@repo/database'
import type { Access, Where } from 'payload'
import { getRequestTenantId } from './tenant-access'
import {
  getGrantedStoreIds,
  getGrantedTenantIds,
  STORE_DELETE_ROLES,
  STORE_READ_ROLES,
  STORE_WRITE_ROLES,
  TENANT_DELETE_ROLES,
  TENANT_READ_ROLES,
  TENANT_WRITE_ROLES,
} from './scoped-access'

type TargetRelationTo = 'stores' | 'users' | 'reviews' | 'menus' | 'profiles' | 'seats'

type RequestLike = {
  user?: unknown
  headers?: unknown
  query?: unknown
  payload?: {
    find?: unknown
  }
  __profileIdsCache?: Array<string | number>
} | null

type PolymorphicTargetInput =
  | {
      relationTo?: unknown
      value?: unknown
    }
  | null
  | undefined

const publicImageTargetTypes: TargetRelationTo[] = ['stores', 'reviews', 'menus']
const tenantManagedImageTargetTypes: TargetRelationTo[] = [
  'stores',
  'reviews',
  'menus',
  'seats',
]

function getUserId(req: RequestLike): string | number | null {
  if (!req || typeof req.user !== 'object' || req.user === null) {
    return null
  }

  const user = req.user as { id?: string | number | null }
  return user.id ?? null
}

function normalizeId(value: unknown): string | number | null {
  if (typeof value === 'string' || typeof value === 'number') {
    return value
  }

  if (typeof value === 'object' && value !== null && 'id' in value) {
    const maybeId = (value as { id?: string | number | null }).id
    if (typeof maybeId === 'string' || typeof maybeId === 'number') {
      return maybeId
    }
  }

  return null
}

function getData(args: unknown): Record<string, unknown> | null {
  if (!args || typeof args !== 'object' || !('data' in args)) {
    return null
  }

  const data = (args as { data?: unknown }).data
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : null
}

function parseTarget(
  target: PolymorphicTargetInput | unknown,
): { relationTo: TargetRelationTo; value: string | number } | null {
  if (!target || typeof target !== 'object') {
    return null
  }

  const relationTo =
    'relationTo' in target && typeof target.relationTo === 'string'
      ? target.relationTo
      : null
  const value = 'value' in target ? normalizeId(target.value) : null

  if (
    relationTo !== 'stores' &&
    relationTo !== 'users' &&
    relationTo !== 'reviews' &&
    relationTo !== 'menus' &&
    relationTo !== 'profiles' &&
    relationTo !== 'seats'
  ) {
    return null
  }

  if (!value) {
    return null
  }

  return {
    relationTo,
    value,
  }
}

function buildTargetWhere(
  relationTo: TargetRelationTo,
  values: Array<string | number>,
): Where | false {
  if (values.length === 0) {
    return false
  }

  return {
    and: [
      {
        'target.relationTo': {
          equals: relationTo,
        },
      },
      values.length === 1
        ? {
            'target.value': {
              equals: values[0]!,
            },
          }
        : {
            'target.value': {
              in: values,
            },
          },
    ],
  }
}

function buildTargetTypeWhere(relationTos: TargetRelationTo[]): Where | false {
  if (relationTos.length === 0) {
    return false
  }

  return {
    or: relationTos.map((relationTo) => ({
      'target.relationTo': {
        equals: relationTo,
      },
    })),
  }
}

function buildAndWhere(...clauses: Array<Where | false>): Where | false {
  if (clauses.some((clause) => clause === false)) {
    return false
  }

  const filtered = clauses.filter((clause): clause is Where => clause !== false)
  if (filtered.length === 0) {
    return false
  }

  if (filtered.length === 1) {
    return filtered[0]!
  }

  return {
    and: filtered,
  }
}

function buildOrWhere(...clauses: Array<Where | false>): Where | false {
  const filtered = clauses.filter((clause): clause is Where => clause !== false)
  if (filtered.length === 0) {
    return false
  }

  if (filtered.length === 1) {
    return filtered[0]!
  }

  return {
    or: filtered,
  }
}

async function getOwnProfileIds(req: RequestLike): Promise<Array<string | number>> {
  if (!req) {
    return []
  }

  if (Array.isArray(req.__profileIdsCache)) {
    return req.__profileIdsCache
  }

  const userId = getUserId(req)
  if (!userId || typeof req.payload?.find !== 'function') {
    return []
  }

  const find = req.payload.find as (args: {
    collection: string
    where: unknown
    limit: number
    depth: number
    overrideAccess: boolean
    pagination: boolean
  }) => Promise<{ docs?: Array<{ id?: string | number | null }> }>

  const result = await find({
    collection: 'profiles',
    where: {
      user: {
        equals: userId,
      },
    },
    limit: 20,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })

  const ids = (result.docs ?? [])
    .map((doc) => doc.id)
    .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number')
  req.__profileIdsCache = ids
  return ids
}

export async function getFeatureTagReadWhere(req: RequestLike): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_READ_ROLES)
  const storeIds = await getGrantedStoreIds(req, STORE_READ_ROLES)
  const userId = getUserId(req)

  return buildOrWhere(
    buildAndWhere(
      tenantIds.length > 0
        ? {
            tenant_id: {
              in: tenantIds,
            },
          }
        : false,
      {
        'target.relationTo': {
          equals: 'stores',
        },
      },
    ),
    buildTargetWhere('stores', storeIds),
    userId ? buildTargetWhere('users', [userId]) : false,
  )
}

export async function getFeatureTagWriteWhere(req: RequestLike): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_WRITE_ROLES)
  const storeIds = await getGrantedStoreIds(req, STORE_WRITE_ROLES)
  const userId = getUserId(req)

  return buildOrWhere(
    buildAndWhere(
      tenantIds.length > 0
        ? {
            tenant_id: {
              in: tenantIds,
            },
          }
        : false,
      {
        'target.relationTo': {
          equals: 'stores',
        },
      },
    ),
    buildTargetWhere('stores', storeIds),
    userId ? buildTargetWhere('users', [userId]) : false,
  )
}

export async function getFeatureTagDeleteWhere(req: RequestLike): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_DELETE_ROLES)
  const storeIds = await getGrantedStoreIds(req, STORE_DELETE_ROLES)

  return buildOrWhere(
    buildAndWhere(
      tenantIds.length > 0
        ? {
            tenant_id: {
              in: tenantIds,
            },
          }
        : false,
      {
        'target.relationTo': {
          equals: 'stores',
        },
      },
    ),
    buildTargetWhere('stores', storeIds),
  )
}

export async function canCreateFeatureTag(args: {
  req: RequestLike
  data?: unknown
}): Promise<boolean> {
  const data = getData(args) ?? (args.data && typeof args.data === 'object'
    ? (args.data as Record<string, unknown>)
    : null)
  const target = parseTarget(data?.target)

  if (!target) {
    return false
  }

  if (target.relationTo === 'users') {
    return getUserId(args.req) === target.value
  }

  const tenantIds = await getGrantedTenantIds(args.req, TENANT_WRITE_ROLES)
  const storeIds = await getGrantedStoreIds(args.req, STORE_WRITE_ROLES)
  const tenantId = typeof data?.tenant_id === 'string' ? data.tenant_id : null

  if (target.relationTo === 'stores' && storeIds.includes(target.value)) {
    return true
  }

  return Boolean(tenantId && tenantIds.includes(tenantId) && target.relationTo === 'stores')
}

async function getPublicImageWhere(req: RequestLike): Promise<Where | false> {
  const tenantId = await getRequestTenantId(req)
  if (!tenantId) {
    return false
  }

  return buildAndWhere(
    tenantWhere(tenantId),
    buildTargetTypeWhere(publicImageTargetTypes),
  )
}

export async function getImageReadWhere(req: RequestLike): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_READ_ROLES)
  const storeIds = await getGrantedStoreIds(req, STORE_READ_ROLES)
  const ownProfileIds = await getOwnProfileIds(req)

  return buildOrWhere(
    await getPublicImageWhere(req),
    buildAndWhere(
      tenantIds.length > 0
        ? {
            tenant_id: {
              in: tenantIds,
            },
          }
        : false,
      buildTargetTypeWhere(tenantManagedImageTargetTypes),
    ),
    buildTargetWhere('stores', storeIds),
    buildTargetWhere('profiles', ownProfileIds),
  )
}

export async function getImageWriteWhere(req: RequestLike): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_WRITE_ROLES)
  const storeIds = await getGrantedStoreIds(req, STORE_WRITE_ROLES)
  const ownProfileIds = await getOwnProfileIds(req)

  return buildOrWhere(
    buildAndWhere(
      tenantIds.length > 0
        ? {
            tenant_id: {
              in: tenantIds,
            },
          }
        : false,
      buildTargetTypeWhere(tenantManagedImageTargetTypes),
    ),
    buildTargetWhere('stores', storeIds),
    buildTargetWhere('profiles', ownProfileIds),
  )
}

export async function getImageDeleteWhere(req: RequestLike): Promise<Where | false> {
  const tenantIds = await getGrantedTenantIds(req, TENANT_DELETE_ROLES)
  const storeIds = await getGrantedStoreIds(req, STORE_DELETE_ROLES)
  const ownProfileIds = await getOwnProfileIds(req)

  return buildOrWhere(
    buildAndWhere(
      tenantIds.length > 0
        ? {
            tenant_id: {
              in: tenantIds,
            },
          }
        : false,
      buildTargetTypeWhere(tenantManagedImageTargetTypes),
    ),
    buildTargetWhere('stores', storeIds),
    buildTargetWhere('profiles', ownProfileIds),
  )
}

export async function canCreateImage(args: {
  req: RequestLike
  data?: unknown
}): Promise<boolean> {
  const data = getData(args) ?? (args.data && typeof args.data === 'object'
    ? (args.data as Record<string, unknown>)
    : null)
  const target = parseTarget(data?.target)

  if (!target) {
    return false
  }

  if (target.relationTo === 'profiles') {
    const ownProfileIds = await getOwnProfileIds(args.req)
    return ownProfileIds.includes(target.value)
  }

  const tenantIds = await getGrantedTenantIds(args.req, TENANT_WRITE_ROLES)
  const storeIds = await getGrantedStoreIds(args.req, STORE_WRITE_ROLES)
  const tenantId = typeof data?.tenant_id === 'string' ? data.tenant_id : null

  if (target.relationTo === 'stores' && storeIds.includes(target.value)) {
    return true
  }

  return Boolean(
    tenantId &&
      tenantIds.includes(tenantId) &&
      tenantManagedImageTargetTypes.includes(target.relationTo),
  )
}

export function createFeatureTagReadAccess(): Access {
  return async ({ req }) => getFeatureTagReadWhere(req)
}

export function createFeatureTagWriteAccess(): Access {
  return async ({ req }) => getFeatureTagWriteWhere(req)
}

export function createFeatureTagDeleteAccess(): Access {
  return async ({ req }) => getFeatureTagDeleteWhere(req)
}

export const createFeatureTagCreateAccess: Access = async ({ req, data }) =>
  canCreateFeatureTag({ req, data })

export function createImageReadAccess(): Access {
  return async ({ req }) => getImageReadWhere(req)
}

export function createImageWriteAccess(): Access {
  return async ({ req }) => getImageWriteWhere(req)
}

export function createImageDeleteAccess(): Access {
  return async ({ req }) => getImageDeleteWhere(req)
}

export const createImageCreateAccess: Access = async ({ req, data }) =>
  canCreateImage({ req, data })

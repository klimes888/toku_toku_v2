export const registeredCollectionSlugs = [
  'permissions',
  'roles',
  'tenants',
  'access_grants',
  'stores',
  'users',
  'reviews',
  'ranking_segments',
  'store_rankings',
  'ranking_factors',
  'store_ranking_factors',
  'popular-times',
  'images',
  'profiles',
  'menu-groups',
  'menus',
  'store_price_range',
  'genres',
  'payments',
  'store_opening_hours',
  'store_special_hours',
  'seats',
  'categories',
  'location-categories',
  'ratings',
  'feature_tags',
  'feature_stores',
] as const

export type RegisteredCollectionSlug = (typeof registeredCollectionSlugs)[number]
export type CollectionTenantScope = 'tenant' | 'shared' | 'system'
export type TenantWrapperMode = 'apply' | 'exclude'
export type TenantWrapperExclusionReason =
  | 'shared-master-data'
  | 'shared-relational-data'
  | 'global-user-data'
  | 'system-internal'
export type CollectionPublicReadIntent = 'none' | 'candidate' | 'expected'
export type CollectionSensitivity = 'public' | 'internal' | 'sensitive' | 'pii'
export type PermissionPolicyNeed = 'low' | 'candidate' | 'required'
export type FieldRestrictionNeed = 'none' | 'candidate' | 'required'

export type CollectionPolicy = {
  scope: CollectionTenantScope
  tenantWrapper: TenantWrapperMode
  publicReadIntent: CollectionPublicReadIntent
  sensitivity: CollectionSensitivity
  permissionPolicy: PermissionPolicyNeed
  fieldRestriction: FieldRestrictionNeed
  notes: string[]
  exclusionReason?: TenantWrapperExclusionReason
}

const defaultCollectionPolicy: CollectionPolicy = {
  scope: 'tenant',
  tenantWrapper: 'apply',
  publicReadIntent: 'none',
  sensitivity: 'internal',
  permissionPolicy: 'required',
  fieldRestriction: 'none',
  notes: ['Unregistered collection policy. Review required before adding enforcement.'],
}

// This registry is metadata only. It should describe collection intent without
// changing runtime access behavior by itself.
export const collectionPolicyRegistry: Record<
  RegisteredCollectionSlug,
  CollectionPolicy
> = {
  permissions: {
    scope: 'system',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['System-managed permission catalog.'],
    exclusionReason: 'system-internal',
  },
  roles: {
    scope: 'system',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['System-managed scoped role templates.'],
    exclusionReason: 'system-internal',
  },
  tenants: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Tenant bootstrap/admin data. Source read:true is still tenant-wrapped today.'],
  },
  access_grants: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Scoped tenant/store membership assignments for authenticated users.'],
  },
  stores: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Primary storefront entity. Guest public-read likely needed later.'],
  },
  users: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['Auth collection. Future self-service and admin policies will need separation.'],
  },
  reviews: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Store-facing content likely intended for public read later.'],
  },
  ranking_segments: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Ranking configuration/support data.'],
  },
  store_rankings: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Ranking outputs may become public-facing.'],
  },
  ranking_factors: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Ranking factor dictionary/configuration.'],
  },
  store_ranking_factors: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Per-store ranking factor output.'],
  },
  'popular-times': {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Store detail UX candidate; guest access still blocked today.'],
  },
  images: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['Upload metadata spans stores, reviews, profiles, menus, and seats.'],
  },
  genres: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Shared master-like taxonomy with relationships back to tenant-scoped data.'],
    exclusionReason: 'shared-master-data',
  },
  profiles: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['User-linked global profile data. Current read/update access remains a known risk.'],
    exclusionReason: 'global-user-data',
  },
  'menu-groups': {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Store menu grouping content.'],
  },
  menus: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Menu content likely needed on public store detail surfaces.'],
  },
  store_price_range: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Store-facing value object; source fields do not include direct store relation.'],
  },
  payments: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Store-linked payment method data. Scoped through direct store relation.'],
  },
  store_opening_hours: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Store detail candidate. Source currently comments out direct store relation.'],
  },
  store_special_hours: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Store detail candidate with explicit store relation.'],
  },
  seats: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Store-linked seating resource with categories and thumbnails.'],
  },
  categories: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Shared category master used across store/menu/feature systems.'],
    exclusionReason: 'shared-master-data',
  },
  'location-categories': {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Looks master-like, but runtime behavior is tenant-scoped today. 확인 필요.'],
  },
  ratings: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Store-facing rating summary data.'],
  },
  feature_tags: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Preference/matching data can target stores or users and will need permission boundaries.'],
  },
  feature_stores: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['Contains AI summaries, feature evidence, input_snapshot, and raw_ai_response.'],
  },
}

export function getCollectionPolicy(slug: string): CollectionPolicy {
  return collectionPolicyRegistry[slug as RegisteredCollectionSlug] ?? {
    ...defaultCollectionPolicy,
    notes: [...defaultCollectionPolicy.notes],
  }
}

export function shouldApplyTenantWrapper(slug: string): boolean {
  return getCollectionPolicy(slug).tenantWrapper === 'apply'
}

export function isPublicReadCandidate(slug: string): boolean {
  return getCollectionPolicy(slug).publicReadIntent !== 'none'
}

export function isSensitiveCollection(slug: string): boolean {
  const sensitivity = getCollectionPolicy(slug).sensitivity
  return sensitivity === 'sensitive' || sensitivity === 'pii'
}

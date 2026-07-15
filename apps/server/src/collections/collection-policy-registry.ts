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
  'popularity_analytics',
  'popular-times',
  'images',
  'profiles',
  'staff-profiles',
  'auth-tokens',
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
  'feature_users',
  'feature_user_surveys',
  'feature_survey_definitions',
  'feature_survey_questions',
  'feature_survey_responses',
  'store_view_events',
  'review-likes',
  'store-likes',
  'tags',
  'store_view_daily_stats',
  'store_view_totals',
] as const

export type RegisteredCollectionSlug =
  (typeof registeredCollectionSlugs)[number]
export type CollectionTenantScope = 'tenant' | 'shared' | 'system'
export type TenantWrapperMode = 'apply' | 'exclude'
export type TenantWrapperExclusionReason =
  | 'shared-master-data'
  | 'shared-relational-data'
  | 'global-user-data'
  | 'system-internal'
  | 'relation-derived-scope'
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
  notes: [
    'Unregistered collection policy. Review required before adding enforcement.',
  ],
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
    notes: [
      'Tenant bootstrap/admin data. Source read:true is still tenant-wrapped today.',
    ],
  },
  access_grants: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: [
      'Scoped tenant/store membership assignments for authenticated users. Tenant scope is stored through the tenant relationship.',
    ],
    exclusionReason: 'relation-derived-scope',
  },
  stores: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: [
      'Primary storefront entity. Guest public-read likely needed later.',
    ],
  },
  users: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: [
      'Auth identity is global. Tenant/store membership is resolved through access_grants.',
    ],
    exclusionReason: 'global-user-data',
  },
  reviews: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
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
  popularity_analytics: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: [
      'AI-powered popularity analysis with quantitative and qualitative scores. May become public-facing.',
    ],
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
  'popular-times': {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  images: {
    scope: 'tenant',
    tenantWrapper: 'apply',
    publicReadIntent: 'candidate',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: [
      'Upload metadata spans stores, reviews, profiles, menus, and seats.',
    ],
  },
  genres: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: [
      'Shared master-like taxonomy with relationships back to tenant-scoped data.',
    ],
    exclusionReason: 'shared-master-data',
  },
  profiles: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: [
      'User-linked global profile data. Current read/update access remains a known risk.',
    ],
    exclusionReason: 'global-user-data',
  },
  'staff-profiles': {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: [
      'HR-oriented staff profile data linked to a user and managed through tenant/store scoped permissions.',
    ],
    exclusionReason: 'relation-derived-scope',
  },
  'auth-tokens': {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['Reusable auth token store for OTP, email verification, reset, and login flows.'],
    exclusionReason: 'system-internal',
  },
  'menu-groups': {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  menus: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  store_price_range: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  payments: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  store_opening_hours: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  store_special_hours: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  seats: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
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
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'candidate',
    fieldRestriction: 'none',
    notes: ['Shared location taxonomy used for public discovery filters.'],
    exclusionReason: 'shared-master-data',
  },
  ratings: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'expected',
    sensitivity: 'public',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Tenant scope is derived from the related store.'],
    exclusionReason: 'relation-derived-scope',
  },
  feature_tags: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: [
      'Preference/matching data can target stores or users and will need permission boundaries.',
    ],
    exclusionReason: 'relation-derived-scope',
  },
  feature_stores: {
    scope: 'tenant',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'sensitive',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: [
      'Contains AI summaries, feature evidence, input_snapshot, and raw_ai_response. Tenant scope is derived from the related store.',
    ],
    exclusionReason: 'relation-derived-scope',
  },
  feature_users: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['User preference vector data linked to profiles; not tenant-owned.'],
    exclusionReason: 'global-user-data',
  },
  feature_user_surveys: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: [
      'Survey-derived preference vector data linked to profiles; preserves explicit user answers separately from behavior-based scoring.',
    ],
    exclusionReason: 'global-user-data',
  },
  feature_survey_definitions: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Shared survey definition master with type/version based rollout.'],
    exclusionReason: 'shared-master-data',
  },
  feature_survey_questions: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'none',
    notes: ['Shared question bank bound to survey definitions and feature mappings.'],
    exclusionReason: 'shared-master-data',
  },
  feature_survey_responses: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'pii',
    permissionPolicy: 'required',
    fieldRestriction: 'required',
    notes: ['User survey responses with snapshot answers and resolved preference mappings.'],
    exclusionReason: 'global-user-data',
  },
  store_view_events: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Store view event log keyed by profile/session/store; not tenant-owned.'],
    exclusionReason: 'global-user-data',
  },
  store_view_daily_stats: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Daily store view rollups for popularity and analytics; not tenant-owned.'],
    exclusionReason: 'global-user-data',
  },
  store_view_totals: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['Cumulative store view rollups for popularity and analytics; not tenant-owned.'],
    exclusionReason: 'global-user-data',
  },
  'review-likes': {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['User like edges for reviews; not tenant-owned.'],
    exclusionReason: 'global-user-data',
  },
  'store-likes': {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'none',
    sensitivity: 'internal',
    permissionPolicy: 'required',
    fieldRestriction: 'candidate',
    notes: ['User like edges for stores; not tenant-owned.'],
    exclusionReason: 'global-user-data',
  },
  tags: {
    scope: 'shared',
    tenantWrapper: 'exclude',
    publicReadIntent: 'candidate',
    sensitivity: 'internal',
    permissionPolicy: 'candidate',
    fieldRestriction: 'candidate',
    notes: ['Shared tag dictionary across tenants; not tenant-owned.'],
    exclusionReason: 'shared-master-data',
  },
}

export function getCollectionPolicy(slug: string): CollectionPolicy {
  return (
    collectionPolicyRegistry[slug as RegisteredCollectionSlug] ?? {
      ...defaultCollectionPolicy,
      notes: [...defaultCollectionPolicy.notes],
    }
  )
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

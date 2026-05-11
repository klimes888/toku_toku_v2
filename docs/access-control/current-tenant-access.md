# Current Tenant Access

This document records the current Payload tenant wrapper and policy-enforcement behavior.

## Why a collection policy registry exists now

`apps/server/src/collections/shared.ts` now contains an explicit collection policy registry.

The registry started as metadata-only, but parts of it are now enforced through
the collection policy wrapper layer.

Its current purpose is to keep per-collection intent in one place while enabling small,
incremental enforcement steps such as:

- public-read helpers
- permission wrappers
- field-level restrictions
- audit or internal-only handling

The first helper layer now lives in `apps/server/src/access/policy-helpers.ts`.
Some helpers still only expose status, but `withCollectionPolicyAccess()` now applies
the first real collection-level enforcement rules.

## Collection wrapping flow

- `apps/server/src/payload.config.ts` builds a static `Collections` array.
- Every registered collection is passed through `createTenantCollection(collection)`.
- `createTenantCollection` lives in `apps/server/src/collections/shared.ts`.

## What `createTenantCollection` does

- Adds a `tenant_id` field if the collection does not already define one.
- Ensures `syncTenantField` is attached to any existing `tenant_id` field.
- Wraps `read`, `create`, `update`, and `delete` access with tenant-aware access helpers.
- Now does those steps through smaller internal phases:
  - tenant field policy
  - tenant access policy
  - final collection policy skeleton pass-through

This wrapper now ends in a real collection-policy pass instead of a pure no-op skeleton.

## Collection policy registry

The old bare `IgnoreCollections` blacklist has been replaced with a registry entry for
every currently registered collection slug.

Each policy currently records:

- scope intent
- tenant wrapper apply/exclude state
- public read intent
- sensitivity
- future permission-policy need
- field-level restriction need
- notes/risk memo

Default fallback for unknown slugs:

- `scope: 'tenant'`
- `tenantWrapper: 'apply'`
- `publicReadIntent: 'none'`
- `sensitivity: 'internal'`

This fallback is deliberately conservative and exists only for safety.
The actual goal is to keep all registered collection slugs explicitly listed in the registry.

## Tenant wrapper exclusion entries

These entries still preserve the previous runtime behavior:

| slug | scope | tenant wrapper | reason |
|---|---|---|---|
| `genres` | `shared` | `exclude` | `shared-master-data` |
| `profiles` | `shared` | `exclude` | `global-user-data` |
| `seats` | `shared` | `exclude` | `shared-relational-data` |
| `categories` | `shared` | `exclude` | `shared-master-data` |
| `payments` | `shared` | `exclude` | `shared-relational-data` |

Meaning today for `tenantWrapper: 'exclude'`:

- no `tenant_id` field injection
- no tenant access wrapping
- original collection `access` config is returned as-is

This is still a full tenant-wrapper opt-out, not a partial exemption.
The change is structural and documentary: code can now distinguish shared master-like data,
shared relational data, global user data, public-read intent, and sensitivity, without enforcing them yet.

## Tenant access helper behavior

File: `apps/server/src/access/tenant-access.ts`

- `tenantReadAccess`
  - returns `false` when `req.user` or `req.user.tenant_id` is missing
  - returns `{ tenant_id: { equals: <tenantId> } }` when tenant exists
- `tenantCreateAccess`
  - returns `true` only when `req.user.tenant_id` exists
- `tenantBootstrapAccess`
  - currently behaves the same as `tenantCreateAccess`
- `syncTenantField`
  - overwrites `tenant_id` with `req.user.tenant_id` when available
  - otherwise preserves the incoming field value

## Important note about `composeAccess`

File: `apps/server/src/collections/shared.ts`

`composeAccess` combines access with AND-like semantics:

- `object + object` => `{ and: [objectA, objectB] }`
- `false + anything` => `false`
- `anything + false` => `false`
- `true + object` => `object`
- `object + true` => `object`

This means a tenant filter object is preserved even when a collection's existing access returns `true`.

## Why guest public read is blocked today

For wrapped collections, `tenantReadAccess` runs before the collection's own `read` access.

- guest request => `tenantReadAccess` returns `false`
- composed result => `false`

So a collection that declares `read: () => true` is still not publicly readable for guests once wrapped.

For authenticated tenant users, the tenant filter object is now preserved instead of collapsing to `true`.

## Public read enforcement

Collections marked with `publicReadIntent: 'expected'` are now opened for `read`
through the collection policy wrapper, but guest reads now require tenant context.

That currently affects tenant-wrapped public content collections such as:

- `stores`
- `menus`
- `menu-groups`
- `reviews`
- `popular-times`
- `store_opening_hours`
- `store_special_hours`
- `ratings`

Shared collections such as `genres` and `categories` were already effectively public because
they were wrapper-excluded and source-defined with `read: true`.

Guest tenant context is now resolved in `apps/server/src/access/tenant-access.ts`.

Current sources, in priority order:

1. authenticated user `req.user.tenant_id`
2. public header/query tenant id
   - `x-tenant-id`
   - `tenant_id`
3. public header/query tenant slug resolved through `tenants`
   - `x-tenant-slug`
   - `x-tenant`
   - `tenant_slug`
   - `tenant`

Current guest behavior:

- guest + tenant context present
  - read is allowed for public tenant-scoped collections
  - result is restricted to `{ tenant_id: { equals: resolvedTenantId } }`
- guest + tenant context missing
  - read is denied for tenant-scoped public collections

This is a safer first version, but still not fully production-ready.
Header/query supplied tenant context is acceptable in development, but likely needs
host/path-based resolution or a stricter public identifier policy later.

The public-read helper layer reflects the current state:

- `getPublicReadHelperStatus(slug)` returns both intent and whether the policy is now active

## Sensitive and self-scoped enforcement

The first stricter collection policies now apply to `users` and `profiles`.

- `users`
  - `read` is self-scoped
  - `update` is self-scoped
  - `create` is denied by policy wrapper
  - `delete` is denied by policy wrapper
- `profiles`
  - remains tenant-wrapper excluded
  - but `read` is no longer globally true
  - `update` is no longer globally true
  - both are now self-scoped by `user` relation

This is the first concrete fix for the most dangerous pre-existing access hole.

Other sensitive/internal collections such as `feature_stores`, `feature_tags`, `images`,
`tenants`, and ranking internals are still non-public, and remain gated by the existing
authenticated and tenant-scoped behavior.

## Sensitive collection candidates

The registry now marks several collections as likely sensitive:

- `users`
- `profiles`
- `images`
- `feature_tags`
- `feature_stores`

This is still mostly collection-level enforcement only. No field-level enforcement is added in this PR.

The same applies to field-restriction helpers:

- `getFieldRestrictionHelperStatus(slug)` reports `required`, `candidate`, or `none`
- no field-level access rules are attached yet

## Current bootstrap limitation

`bootstrap: true` only changes which create helper is selected inside `createTenantCollection`.

Today:

- `tenantBootstrapAccess`
- `tenantCreateAccess`

have the same implementation, so `bootstrap` currently does not change runtime create behavior.

## No global admin bypass today

Current tenant resolution only reads `req.user.tenant_id`.

There is no separate concept yet for:

- system admin
- global admin
- cross-tenant bypass
- collection-specific permission grants

The seeded `system` tenant user is still just a tenant-scoped user in the current access layer.

## Why future collection permission policy is still needed

The current wrapper only expresses:

- tenant-scoped access
- full opt-out via explicit tenant-policy override

What is still missing:

- role-based write policies
- per-collection exceptions
- field-level sensitivity rules
- system-wide bypass rules
- production-grade guest tenant resolution for public data
- scoped admin/member models

Permission helpers and field-restriction helpers still exist, but they are not yet a full
role/permission system. The current enforcement is intentionally small and collection-specific.

## Safer first enforcement direction

If the next PR starts real enforcement, the safer first direction is likely:

- scoped admin/member model or global roles for sensitive/internal writes
- especially `feature_stores`, `feature_tags`, `images`, and tenant admin flows

The next critical pieces are:

- minimal admin/global bypass for operational workflows
- stronger public tenant resolution than raw header/query input
- eventually scoped tenant/store membership

# Current Tenant Access

This document records the current Payload tenant wrapper behavior without changing runtime semantics.

## Why a collection policy registry exists now

`apps/server/src/collections/shared.ts` now contains an explicit collection policy registry.

This registry is metadata only.
It does not grant public read, role permissions, field restrictions, or audit behavior by itself.

Its current purpose is to keep per-collection intent in one place so future work can add:

- public-read helpers
- permission wrappers
- field-level restrictions
- audit or internal-only handling

The first helper layer now lives in `apps/server/src/access/policy-helpers.ts`.
Those helpers still do not enforce access. They only translate registry metadata
into a shape that later wrappers can consume.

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

This does not change runtime behavior yet.
It only creates a clearer composition point for future wrappers.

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

## Tenant wrapper and public-read intent are different things

The registry can mark a collection as a public-read candidate or expected public content,
but that does not change current runtime access.

Example:

- `stores.publicReadIntent = 'expected'`
- current wrapped `stores.read` is still guest-blocked because `tenantReadAccess` returns `false` without `req.user.tenant_id`

This separation is intentional so future PRs can add public-read helpers without overloading tenant-wrapper metadata.

The current helper layer reflects this explicitly:

- `getPublicReadHelperStatus(slug)` returns metadata intent
- `isPolicyEnabled` is always `false` for now

## Why excluded collections still need follow-up policy work

- `profiles`
  - remains fully outside tenant wrapper even though it relates to `users`
  - current `read: true`, `update: true` is still a notable risk
- `seats`
  - remains excluded as shared relational data, but it relates to `images` and `categories`
  - tenant/public intent is still not encoded beyond the wrapper exclusion
- `payments`
  - remains excluded as shared relational data even though it contains a `stores` relation
  - this is behavior-preserving today, not a claim that the boundary is correct

`genres` and `categories` look closer to shared master data than the three cases above,
but they still have no explicit public-read or admin-write policy layer yet.

## Sensitive collection candidates

The registry now marks several collections as likely sensitive:

- `users`
- `profiles`
- `images`
- `feature_tags`
- `feature_stores`

This is still only metadata. No field-level enforcement is added in this PR.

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

## Why future collection permission policy is needed

The current wrapper only expresses:

- tenant-scoped access
- full opt-out via explicit tenant-policy override

It does not express:

- guest/public read rules
- role-based write policies
- per-collection exceptions
- field-level sensitivity rules
- system-wide bypass rules

This registry is intentionally a small step toward a future collection policy registry,
helper layer, or wrapper pipeline, without changing current runtime enforcement yet.

## Permission helper skeleton

`apps/server/src/access/policy-helpers.ts` now also contains:

- `getPermissionPolicyHelperStatus(slug)`
- `withPermissionAccessSkeleton(config)`
- `withCollectionPolicySkeleton(config)`

Today these are scaffolding only:

- permission status is metadata-only
- wrapper skeletons are no-op pass-throughs
- `createTenantCollection` does not call them yet

This keeps the current runtime stable while creating a clear attachment point for later wrapper composition.

## Current wrapper composition point

`createTenantCollection` now passes its final `CollectionConfig` through a policy skeleton stage.

Today that stage is still a no-op:

- it does not change `access`
- it does not change `fields`
- it does not enable public read
- it does not enforce permission policy
- it does not attach field-level restrictions

This is the most likely place to start future wrapper composition without changing `payload.config.ts`
or renaming the collection wrapper entry point.

## Safer first enforcement direction

If the next PR starts real enforcement, the safer first direction is likely:

- narrow internal/sensitive collection protection first
- especially `feature_stores`, `feature_tags`, possibly `images`

That is safer than opening guest public read on `stores`/`menus`/`reviews` first,
because public-read changes have a wider surface area and higher regression risk.

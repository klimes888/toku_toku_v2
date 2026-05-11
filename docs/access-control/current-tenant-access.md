# Current Tenant Access

This document records the current Payload tenant wrapper behavior without changing runtime semantics.

## Collection wrapping flow

- `apps/server/src/payload.config.ts` builds a static `Collections` array.
- Every registered collection is passed through `createTenantCollection(collection)`.
- `createTenantCollection` lives in `apps/server/src/collections/shared.ts`.

## What `createTenantCollection` does

- Adds a `tenant_id` field if the collection does not already define one.
- Ensures `syncTenantField` is attached to any existing `tenant_id` field.
- Wraps `read`, `create`, `update`, and `delete` access with tenant-aware access helpers.

## IgnoreCollections

Current ignore list:

- `genres`
- `profiles`
- `seats`
- `categories`
- `payments`

Meaning today:

- no `tenant_id` field injection
- no tenant access wrapping
- original collection `access` config is returned as-is

This is a full tenant-wrapper opt-out, not a partial exemption.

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
- full opt-out via ignore list

It does not express:

- guest/public read rules
- role-based write policies
- per-collection exceptions
- field-level sensitivity rules
- system-wide bypass rules

Those will need an additional policy layer on top of the current tenant wrapper.

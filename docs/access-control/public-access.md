# Public Access

This document covers guest/public access only.
It does not describe internal admin or scoped membership behavior.

## Current rule

Guest public read is allowed only when both conditions hold:

- the collection is public-facing in the policy registry
- a tenant context can be resolved for the request

Without tenant context, tenant-scoped public collections return `false`.

## Tenant context sources

| Priority | Source | Notes |
|---|---|---|
| 1 | `req.user.tenant_id` | Authenticated tenant always wins. |
| 2 | `x-tenant-id` header | Guest/public direct tenant id. |
| 3 | `tenant_id` query | Guest/public direct tenant id. |
| 4 | `x-tenant-slug` / `x-tenant` header | Resolved through `tenants`. |
| 5 | `tenant_slug` / `tenant` query | Resolved through `tenants`. |

Slug-based resolution uses the `tenants` collection.

## Guest-readable surfaces

### Tenant-scoped public collections

These require a resolved tenant context:

- `stores`
- `menus`
- `menu-groups`
- `reviews`
- `popular-times`
- `store_opening_hours`
- `store_special_hours`
- `ratings`

### Shared master collections

These are public without tenant context because they are wrapper-excluded and source-defined as public:

- `genres`
- `categories`

## Partially public target-aware access

`images` has a public-read path, but only for specific targets and only with tenant context.

| Target | Current status |
|---|---|
| `stores` | Public-read path is active with tenant context. |
| `reviews` | Public-read path is active with tenant context. |
| `menus` | Public-read path is active with tenant context. |
| `profiles` | Private / self-only. |
| `seats` | Tenant/store operational target, not public. |

## No-context behavior

| Case | Result |
|---|---|
| Guest request without tenant context | `false` for tenant-scoped public collections |
| Guest request with tenant context | Tenant-scoped public collections return tenant-scoped `where` clauses |
| Authenticated request with `req.user.tenant_id` | Authenticated tenant wins over public context |

## Production hardening TODO

| Topic | Status |
|---|---|
| Header/query tenant resolution | Works today, but is not production hardened. |
| Host/path/domain routing | Not implemented yet. |
| Public identifier policy | Not finalized. |


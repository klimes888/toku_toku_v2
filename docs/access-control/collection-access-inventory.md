# Collection Access Inventory

This file is a compact inventory of the current access model.
For the authoritative per-collection matrix, see [Collection Matrix](./collection-matrix.md).

## Quick notes

| Topic | Current state |
|---|---|
| Collection policy registry | Explicit and active. |
| Public tenant resolution | Active, but header/query based. |
| Scoped access | Active through `AccessGrants`. |
| Target-aware access | Active for `feature_tags` and `images`. |
| Field-level access | Active only for selected `feature_stores` fields. |

## High-signal snapshot

| Bucket | Collections |
|---|---|
| Public shared masters | `genres`, `categories` |
| Tenant-scoped public surfaces | `stores`, `menus`, `menu-groups`, `reviews`, `popular-times`, `store_opening_hours`, `store_special_hours`, `ratings` |
| Scoped operational | `feature_stores`, `feature_tags`, `images`, `ranking_segments`, `store_rankings`, `ranking_factors`, `store_ranking_factors`, `location-categories`, `payments`, `seats`, `store_price_range` |
| Sensitive / PII | `users`, `profiles`, `images`, `feature_tags`, `feature_stores`, `access_grants`, `tenants` |

## Registry reminder

| Dimension | Meaning |
|---|---|
| `scope` | Tenant / shared / system intent. |
| `tenantWrapper` | Whether `createTenantCollection` injects `tenant_id` and composes tenant access. |
| `publicReadIntent` | Candidate vs expected public surface. |
| `sensitivity` | Public / internal / sensitive / pii. |
| `permissionPolicy` | Whether more permission policy is likely required. |
| `fieldRestriction` | Whether field-level access is likely required. |

## Detailed docs

- [README](./README.md)
- [Role Matrix](./role-matrix.md)
- [Collection Matrix](./collection-matrix.md)
- [Public Access](./public-access.md)
- [Scoped Access](./scoped-access.md)
- [Sensitive Fields](./sensitive-fields.md)
- [TODOs](./todos.md)

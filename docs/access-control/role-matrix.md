# Role Matrix

This is a role-level summary. For exact per-collection behavior, see
[Collection Matrix](./collection-matrix.md).

Legend:

- `P` = public read
- `S` = self only
- `T` = tenant scoped
- `O` = store scoped
- `A` = admin/global bypass
- `-` = no access

`member`, `verified`, and `premium` are membership levels, not access roles.
They do not change access by themselves today.

## Global and account baseline

| Role / state | Public content | Users / Profiles | AccessGrants | Shared masters | Ranking | Tenants | Notes |
|---|---|---|---|---|---|---|---|
| `guest` | `P` | `-` | `-` | `P` for shared masters only | `-` | `-` | Public tenant context required for tenant-scoped public content. |
| `member` / `verified` / `premium` | `P` | `S` | `S` | `P` for shared masters only | `T` when scoped grants exist | `T` when scoped grants exist | No direct effect from membership level itself. |
| `restricted member` | `P` | `S` | `S` | `P` for shared masters only | `T` when scoped grants exist | `T` when scoped grants exist | Writes are blocked by account status. |
| `system_operator` | `A` on operational collections | `-` | `-` | `A` on shared masters | `A` on ranking / operational sets | `-` | Operational only; not user/admin management. |
| `system_admin` | `A` | `A` | `A` | `A` | `A` | `A` | Full admin access. |
| `system_owner` | `A` | `A` | `A` | `A` | `A` | `A` | Highest bypass. |

## Tenant scoped roles

| Role | Public content | Users / Profiles | AccessGrants | Operational tenant collections | Ranking | Tenants | Notes |
|---|---|---|---|---|---|---|---|
| `tenant_viewer` | `T` read | `S` only | `S` read | `T` read | `T` read | `T` read | No write access. |
| `tenant_manager` | `T` read/write | `S` only | `S` read | `T` read/write | `T` read/write | `T` read | No delete in most tenant collections. |
| `tenant_admin` | `T` read/write/delete | `S` only | `T` manage own tenant grants | `T` read/write/delete | `T` read/write | `T` read | Cannot grant owner roles. |
| `tenant_owner` | `T` read/write/delete | `S` only | `T` manage own tenant grants | `T` read/write/delete | `T` read/write | `T` read | Highest tenant-scoped role. |

Operational tenant collections here means the tenant-scoped public and internal sets such as:
`stores`, `menus`, `menu-groups`, `reviews`, `feature_stores`, `feature_tags`, `images`,
`popular-times`, `store_opening_hours`, `store_special_hours`, `store_price_range`, `ratings`,
`payments`, `seats`, `ranking_segments`, `store_rankings`, `ranking_factors`, `store_ranking_factors`.

## Store scoped roles

| Role | Public content | Users / Profiles | AccessGrants | Store-scoped collections | Ranking | Tenants | Notes |
|---|---|---|---|---|---|---|---|
| `store_viewer` | `O` read | `S` only | `S` read | `O` read | `O` read | `-` | Read-only for own store. |
| `store_manager` | `O` read/write | `S` only | `S` read | `O` read/write | `O` read/write | `-` | No delete. |
| `store_admin` | `O` read/write/delete | `S` only | `-` | `O` read/write/delete | `O` read/write | `-` | Store admin only. |
| `store_owner` | `O` read/write/delete | `S` only | `-` | `O` read/write/delete | `O` read/write | `-` | Highest store-scoped role. |

Store-scoped collections here means:
`stores`, `menus`, `menu-groups`, `reviews`, `feature_stores`, `popular-times`,
`store_opening_hours`, `store_special_hours`, `store_price_range`, `ratings`, `payments`, `seats`.

## Practical reading rules

| Situation | Meaning |
|---|---|
| `S` | Only the current user's own document(s) are visible. |
| `T` | Access is limited to tenant ids present in AccessGrants or auth context. |
| `O` | Access is limited to store ids present in AccessGrants. |
| `P` | Public read is available only where tenant context is resolved. |
| `A` | Global bypass through `system_owner` / `system_admin` / `system_operator` depending on the collection. |


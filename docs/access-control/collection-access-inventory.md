# Collection Access Inventory

This inventory is a preparation document for future permission-policy work.
It describes the current effective tenant/access state based on source code.
Items marked `확인 필요` require product or architecture decisions before enforcement changes.

| slug | tenant_id effective | wrapper applied | ignore | current access defined | public read possibility | future permission policy | notes |
|---|---|---:|---:|---:|---|---|---|
| `tenants` | yes | yes | no | yes | 확인 필요 | yes | source defines `tenant_id`; wrapped read is tenant-scoped, not guest-public |
| `users` | yes | yes | no | no | low | yes | auth collection; `tenant_id` injected by wrapper |
| `stores` | yes | yes | no | yes | high | yes | guest public read currently blocked; authenticated tenant user read may collapse to `true` because of `composeAccess` |
| `reviews` | yes | yes | no | no | high | yes | no explicit access in source, tenant wrapper only |
| `images` | yes | yes | no | no | 확인 필요 | yes | upload/meta collection; target relation spans multiple collections |
| `profiles` | no | yes | yes | yes | 확인 필요 | yes | fully exempt from tenant wrapper; currently global `read:true`, `update:true` |
| `menu-groups` | yes | yes | no | no | high | yes | no explicit source access |
| `menus` | yes | yes | no | no | high | yes | no explicit source access |
| `feature_tags` | yes | yes | no | yes | 확인 필요 | yes | target can be `stores` or `users`; future permission boundary likely needed |
| `feature_stores` | yes | yes | no | yes | low | yes | contains `input_snapshot` and `raw_ai_response`; sensitive internal analysis data |
| `ranking_segments` | yes | yes | no | no | 확인 필요 | yes | tenant wrapper only |
| `store_rankings` | yes | yes | no | no | high | yes | ranking output may need public exposure later |
| `ranking_factors` | yes | yes | no | no | low | yes | tenant wrapper only |
| `store_ranking_factors` | yes | yes | no | no | low | yes | tenant wrapper only |
| `popular-times` | yes | yes | no | no | high | yes | guest public read currently blocked |
| `store_price_range` | yes | yes | no | yes | 확인 필요 | yes | no direct `store` relation in source fields |
| `store_opening_hours` | yes | yes | no | yes | high | yes | `store` relation commented out in source |
| `store_special_hours` | yes | yes | no | yes | high | yes | explicit `store` relation exists |
| `location-categories` | yes | yes | no | yes | high | yes | behaves tenant-scoped today even though it looks like master data |
| `genres` | no | yes | yes | yes | high | 확인 필요 | global master-like collection; fully exempt from tenant wrapper |
| `categories` | no | yes | yes | yes | high | yes | global master-like collection; shared by store/menu/feature systems |
| `payments` | no | yes | yes | yes | 확인 필요 | yes | ignore-exempt global collection even though it contains store relation |
| `seats` | no | yes | yes | yes | 확인 필요 | yes | ignore-exempt, update requires user but no tenant scoping |
| `ratings` | yes | yes | no | yes | high | yes | no direct `store` relation in source fields |

## Interpretation notes

- `wrapper applied` means the collection is passed to `createTenantCollection` from `payload.config.ts`.
- `ignore` means the wrapper returns early and skips tenant field injection plus tenant access wrapping.
- `tenant_id effective` means the final registered collection has a `tenant_id` field either from source or wrapper injection.
- `public read possibility` is only a planning hint. It does not describe current guest access behavior.

## Known current-state constraints

- Guest public read is blocked for wrapped collections because `tenantReadAccess` returns `false` without `req.user.tenant_id`.
- Ignore collections do not receive any tenant enforcement today.
- `composeAccess` currently has asymmetric mixed boolean/object behavior. This affects wrapped collections that define boolean access like `read: () => true`.

# Collection Matrix

Legend:

- `P` = public read
- `S` = self only
- `T` = tenant scoped
- `O` = store scoped
- `A` = admin/global bypass
- `-` = no access
- `F` = field restricted

`membership_level` is stored on `users`, but it does not change access today.

| Collection | Tenant wrapper | Public read | Guest tenant ctx | Authenticated default | Global admin / operator | Tenant roles | Store roles | Self scope | Field restriction | Target-aware | TODO |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `tenants` | apply | no | no | tenant-only | admin only | yes | no | no | candidate | no | Bootstrap/admin flow separation |
| `access_grants` | apply | no | no | self or tenant-admin | admin only | yes | no | self read | none | no | Invitation / acceptance flow |
| `stores` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Guest tenant resolution hardening |
| `users` | apply | no | no | self only | admin only | no | no | yes | required | no | Signup / admin creation strategy |
| `profiles` | exclude | no | no | self only | admin only | no | no | yes | required | no | Tenant admin visibility decision |
| `reviews` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | candidate | no | Public surface is tenant-context only |
| `ranking_segments` | apply | no | no | tenant-only | admin/operator | yes | no | no | none | no | Internal ranking config |
| `store_rankings` | apply | candidate | no | tenant-only | admin/operator | yes | no | no | none | no | Public rank surface not opened yet |
| `ranking_factors` | apply | no | no | tenant-only | admin/operator | yes | no | no | none | no | Internal ranking config |
| `store_ranking_factors` | apply | no | no | tenant-only | admin/operator | yes | no | no | none | no | Internal ranking output |
| `popular-times` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Store detail candidate |
| `images` | apply | partial | yes | target-dependent | admin/operator | yes | partial | yes | required | yes | Review/menu/store ownership edge cases |
| `menu-groups` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Public surface via tenant context |
| `menus` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Public surface via tenant context |
| `store_price_range` | apply | no | no | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Public-read candidate remains closed |
| `genres` | exclude | yes | no | public master | admin/operator | no | no | no | none | no | Shared master taxonomy |
| `payments` | apply | no | no | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Store-linked resource; shared model removed |
| `store_opening_hours` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Public surface via tenant context |
| `store_special_hours` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Public surface via tenant context |
| `seats` | apply | no | no | tenant/store-scoped | admin/operator | yes | yes | no | candidate | no | Operational seating resource |
| `categories` | exclude | yes | no | public master | admin/operator | no | no | no | none | no | Shared category master |
| `location-categories` | apply | no | no | tenant-only | admin/operator | yes | no | no | none | no | Looks master-like; still tenant-scoped |
| `ratings` | apply | yes | yes | tenant/store-scoped | admin/operator | yes | yes | no | none | no | Public surface via tenant context |
| `feature_tags` | apply | no | no | target-dependent | admin/operator | yes | yes for store target | yes for user target | candidate | yes | User-target visibility still conservative |
| `feature_stores` | apply | no | no | tenant/store-scoped | admin/operator | yes | yes | no | required | no | Raw/debug fields are operator-only |

## Notes

| Topic | Current state |
|---|---|
| Public tenant-scoped read | Requires guest tenant context. |
| Shared master collections | `genres` and `categories` are still wrapper-excluded. |
| `payments` / `seats` | Tenant/store-scoped in current registry and code. |
| `feature_tags` | Target-aware access is active. |
| `images` | Target-aware access is active. |
| Field-level access | Only `feature_stores` internal fields are currently restricted. |

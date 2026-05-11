# Collection Access Inventory

This inventory is a preparation document for future permission-policy work.
It describes the current effective tenant/access state plus the new policy metadata registry.
Items marked `확인 필요` require product or architecture decisions before enforcement changes.

## Registry notes

- The collection policy registry is metadata only.
- `apps/server/src/access/policy-helpers.ts` reads that metadata and exposes helper statuses, but still does not enforce access.
- `createTenantCollection` now has a final policy-skeleton composition point, but that stage is still a no-op.
- `public read intent` does not change current guest access.
- `sensitivity` does not yet trigger field-level restrictions.
- `permission policy` and `field restriction` columns indicate future enforcement need, not active rules.

| slug | scope | tenant wrapper | tenant_id effective | current access defined | public read intent | sensitivity | permission policy | field restriction | notes |
|---|---|---|---|---|---|---|---|---|---|
| `tenants` | tenant | apply | yes | yes | none | internal | required | candidate | bootstrap/admin tenant data; source `read:true` is still tenant-wrapped |
| `users` | tenant | apply | yes | no | none | pii | required | required | auth collection; self/admin separation needed later |
| `stores` | tenant | apply | yes | yes | expected | public | required | none | public storefront candidate; guest read still blocked today |
| `reviews` | tenant | apply | yes | no | expected | public | required | candidate | store-facing content likely needed publicly later |
| `ranking_segments` | tenant | apply | yes | no | none | internal | candidate | none | ranking support/config data |
| `store_rankings` | tenant | apply | yes | no | candidate | public | required | none | ranking output may become public-facing |
| `ranking_factors` | tenant | apply | yes | no | none | internal | candidate | none | ranking factor dictionary/config |
| `store_ranking_factors` | tenant | apply | yes | no | none | internal | candidate | none | per-store ranking factor output |
| `popular-times` | tenant | apply | yes | no | expected | public | required | none | detail-page candidate; guest read still blocked today |
| `images` | tenant | apply | yes | no | candidate | sensitive | required | required | upload/meta data spans stores, reviews, profiles, menus, seats |
| `profiles` | shared | exclude | no | yes | candidate | pii | required | required | wrapper-excluded as `global-user-data`; current global read/update remains risky |
| `menu-groups` | tenant | apply | yes | no | expected | public | required | none | store menu grouping content |
| `menus` | tenant | apply | yes | no | expected | public | required | none | public store-detail candidate |
| `store_price_range` | tenant | apply | yes | yes | candidate | public | candidate | none | source fields do not include direct store relation |
| `genres` | shared | exclude | no | yes | expected | public | candidate | none | wrapper-excluded as `shared-master-data`; still relates to tenant-scoped stores |
| `payments` | shared | exclude | no | yes | candidate | public | required | none | wrapper-excluded as `shared-relational-data`; contains `stores` relation; 확인 필요 |
| `store_opening_hours` | tenant | apply | yes | yes | expected | public | required | none | source comments out direct `store` relation |
| `store_special_hours` | tenant | apply | yes | yes | expected | public | required | none | explicit `store` relation exists |
| `seats` | shared | exclude | no | yes | candidate | public | required | candidate | wrapper-excluded as `shared-relational-data`; no tenant scoping despite relations; 확인 필요 |
| `categories` | shared | exclude | no | yes | expected | public | candidate | none | wrapper-excluded as `shared-master-data`; shared by store/menu/feature systems |
| `location-categories` | tenant | apply | yes | yes | candidate | public | candidate | none | looks master-like but runtime behavior is tenant-scoped today; 확인 필요 |
| `ratings` | tenant | apply | yes | yes | expected | public | required | none | store-facing rating summary data |
| `feature_tags` | tenant | apply | yes | yes | none | sensitive | required | candidate | preference/matching data targeting stores or users |
| `feature_stores` | tenant | apply | yes | yes | none | sensitive | required | required | contains AI summaries, evidence, `input_snapshot`, `raw_ai_response` |

## Interpretation notes

- `tenant wrapper`
  - `apply` means `createTenantCollection` injects or syncs `tenant_id` and composes tenant access
  - `exclude` means wrapper returns early and preserves original collection config
- `tenant_id effective`
  - `yes` means the final registered collection has a `tenant_id` field from source or wrapper injection
- `public read intent`
  - `expected` means the collection looks likely to require public read later
  - `candidate` means public read is plausible but still needs confirmation
  - `none` means no current public-read intent is recorded
- `sensitivity`
  - `public` means content looks broadly displayable if access later allows it
  - `internal` means operational or configuration-oriented data
  - `sensitive` means internal analysis or restricted business data
  - `pii` means user-linked or personally sensitive data

## Current runtime constraints

- Wrapped collections still block guest read because `tenantReadAccess` returns `false` without `req.user.tenant_id`.
- Wrapper-excluded collections still receive no tenant enforcement today.
- `composeAccess` preserves tenant where objects when combined with boolean `true`, but still only expresses AND-style composition.
- The policy registry does not yet enforce public-read, permission, field-level, or audit behavior.
- The new helper layer also does not enforce them yet. Its `isPolicyEnabled` flags remain `false`.
- The new wrapper composition point also does not enforce them yet. It is currently a pass-through stage only.

## Candidate follow-up buckets

- Public-read candidates
  - `stores`, `reviews`, `menus`, `menu-groups`, `popular-times`, `store_opening_hours`, `store_special_hours`, `ratings`
- Sensitive/internal candidates
  - `users`, `profiles`, `images`, `feature_tags`, `feature_stores`, `tenants`
- Field-level restriction candidates
  - `users`, `profiles`, `images`, `feature_stores`, `feature_tags`

## Helper-layer interpretation

- Public-read helpers
  - identify `candidate` vs `expected`
  - do not open guest access
- Permission helpers
  - identify `low` / `candidate` / `required`
  - do not change collection access
- Field-restriction helpers
  - identify `none` / `candidate` / `required`
  - do not attach field-level access rules
- Wrapper skeletons
  - currently no-op pass-throughs
  - are now positioned close to the collection wrapper flow
  - exist only to provide a future composition point

## Safer first enforcement target

If real enforcement starts next, the lower-risk first target is likely:

- internal/sensitive collection protection
  - `feature_stores`
  - `feature_tags`
  - possibly `images`

That is generally safer than opening guest public read for `stores`, `menus`, or `reviews` first.

# Collection Access Inventory

This inventory describes the current effective tenant/access state plus the collection policy registry.
Items marked `확인 필요` require product or architecture decisions before enforcement changes.

## Registry notes

- The collection policy registry is metadata only.
- `apps/server/src/access/policy-helpers.ts` now both exposes helper statuses and applies the first collection-level policy enforcement.
- `apps/server/src/access/tenant-access.ts` now resolves guest tenant context for tenant-scoped public reads.
- `createTenantCollection` now ends in a collection policy wrapper stage.
- `public read intent: expected` can now change current guest access.
- `sensitivity` does not yet trigger field-level restrictions.
- `permission policy` and `field restriction` columns still describe future expansion needs, not a complete role system.

| slug | scope | tenant wrapper | tenant_id effective | guest read now | public read intent | sensitivity | permission policy | field restriction | notes |
|---|---|---|---|---|---|---|---|---|---|
| `tenants` | tenant | apply | yes | no | none | internal | required | candidate | authenticated + tenant-scoped only |
| `users` | tenant | apply | yes | no | none | pii | required | required | now self-scoped for read/update; create/delete denied by policy wrapper |
| `stores` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `reviews` | tenant | apply | yes | tenant-context only | expected | public | required | candidate | guest public read now requires resolved tenant context |
| `ranking_segments` | tenant | apply | yes | no | none | internal | candidate | none | remains non-public tenant/internal |
| `store_rankings` | tenant | apply | yes | no | candidate | public | required | none | still not publicly opened |
| `ranking_factors` | tenant | apply | yes | no | none | internal | candidate | none | remains non-public tenant/internal |
| `store_ranking_factors` | tenant | apply | yes | no | none | internal | candidate | none | remains non-public tenant/internal |
| `popular-times` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `images` | tenant | apply | yes | no | candidate | sensitive | required | required | still non-public; tenant/auth guarded |
| `profiles` | shared | exclude | no | no | candidate | pii | required | required | no longer globally readable/updatable; now self-scoped by `user` relation |
| `menu-groups` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `menus` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `store_price_range` | tenant | apply | yes | no | candidate | public | candidate | none | still not publicly opened; indirect relation shape kept conservative |
| `genres` | shared | exclude | no | yes | expected | public | candidate | none | already effectively public from source access |
| `payments` | shared | exclude | no | yes | candidate | public | required | none | still effectively public; relation to stores remains unresolved |
| `store_opening_hours` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `store_special_hours` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `seats` | shared | exclude | no | yes | candidate | public | required | candidate | still effectively public due wrapper exclusion + source read:true; 확인 필요 |
| `categories` | shared | exclude | no | yes | expected | public | candidate | none | already effectively public from source access |
| `location-categories` | tenant | apply | yes | no | candidate | public | candidate | none | still not publicly opened |
| `ratings` | tenant | apply | yes | tenant-context only | expected | public | required | none | guest public read now requires resolved tenant context |
| `feature_tags` | tenant | apply | yes | no | none | sensitive | required | candidate | still non-public; tenant/auth guarded |
| `feature_stores` | tenant | apply | yes | no | none | sensitive | required | required | still non-public; tenant/auth guarded |

## Interpretation notes

- `tenant wrapper`
  - `apply` means `createTenantCollection` injects or syncs `tenant_id` and composes tenant access
  - `exclude` means wrapper returns early and preserves original collection config
- `tenant_id effective`
  - `yes` means the final registered collection has a `tenant_id` field from source or wrapper injection
- `guest read now`
  - reflects actual current runtime guest read behavior after policy enforcement
  - `tenant-context only` means guest requests must provide resolvable tenant context
- `public read intent`
  - `expected` means the collection looks likely to require public read later
  - `candidate` means public read is plausible but still needs confirmation
  - `none` means no current public-read intent is recorded
- `sensitivity`
  - `public` means content looks broadly displayable if access later allows it
  - `internal` means operational or configuration-oriented data
  - `sensitive` means internal analysis or restricted business data
  - `pii` means user-linked or personally sensitive data

## Guest tenant context sources

Current guest tenant sources, in priority order after authenticated user:

1. `x-tenant-id` header
2. `tenant_id` query
3. `x-tenant-slug` / `x-tenant` header
4. `tenant_slug` / `tenant` query

Slug-based values are resolved through the `tenants` collection.

Authenticated `req.user.tenant_id` always wins over public guest context.

## Current runtime constraints

- Public tenant-scoped collections now require guest tenant context, but resolution is still header/query based.
- Wrapper-excluded collections still do not receive tenant field injection or tenant access wrapping.
- `composeAccess` preserves tenant where objects when combined with boolean `true`, but still only expresses AND-style composition.
- The policy layer now enforces selected collection-level behavior, but it is not yet a complete role/permission system.
- Field-level restrictions are still not enforced even when metadata says `required`.

## Candidate follow-up buckets

- Public-read candidates still not opened
  - `store_price_range`, `location-categories`, `store_rankings`
- Sensitive/internal candidates
  - `users`, `profiles`, `images`, `feature_tags`, `feature_stores`, `tenants`
- Field-level restriction candidates
  - `users`, `profiles`, `images`, `feature_stores`, `feature_tags`

## Helper-layer interpretation

- Public-read helpers
  - identify `candidate` vs `expected`
  - now also reflect whether public-read policy is active
- Permission helpers
  - identify `low` / `candidate` / `required`
  - still do not implement a full role system
- Field-restriction helpers
  - identify `none` / `candidate` / `required`
  - do not attach field-level access rules
- Wrapper skeletons
  - have been replaced by an active collection policy wrapper stage
  - still leave room for future permission and field-level layers

## Safer first enforcement target

If real enforcement starts next, the lower-risk first target is likely:

- minimal admin/global role model for sensitive/internal writes
  - `feature_stores`
  - `feature_tags`
  - `images`
  - `users` / `profiles`

The other urgent follow-up is replacing header/query guest tenant resolution with a stronger public routing model.

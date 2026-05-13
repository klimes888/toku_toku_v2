# Access Control Overview

This folder documents the current Payload CMS access system in the repo.
The implementation is spread across three layers:

- collection policy metadata in `apps/server/src/collections/collection-policy-registry.ts`
- access helpers in `apps/server/src/access/*`
- per-collection source access in `apps/server/src/collections/**`

## Main components

| Component | Code | Current responsibility |
|---|---|---|
| Global roles | `apps/server/src/access/roles.ts` | `system_owner`, `system_admin`, `system_operator` and account-status gates |
| Account status | `apps/server/src/access/roles.ts` / `Users` | `active`, `restricted`, `suspended`, `banned` |
| Membership level | `Users` | `member`, `verified`, `premium`; stored, but not a policy input yet |
| AccessGrants | `apps/server/src/collections/System/AccessGrants/index.ts` | Tenant/store scoped membership assignments |
| Tenant wrapper | `apps/server/src/collections/shared.ts` | Injects `tenant_id`, composes tenant access, applies policy wrapper |
| Collection policy registry | `apps/server/src/collections/collection-policy-registry.ts` | Per-collection scope / sensitivity / public-read intent metadata |
| Public tenant resolution | `apps/server/src/access/tenant-access.ts` | Resolves guest tenant context for public reads |
| Scoped access | `apps/server/src/access/scoped-access.ts` | Reads AccessGrants and builds tenant/store where clauses |
| Target-aware access | `apps/server/src/access/target-access.ts` | Handles polymorphic `feature_tags` and `images` targets |
| Field-level access | `apps/server/src/access/field-access.ts` | Operator-only internal field control for `feature_stores` |

## Effective judgment order

The code combines helpers in this practical order:

1. `account_status`
   - `suspended` and `banned` block access broadly
   - `restricted` blocks writes
2. global role
   - `system_owner`
   - `system_admin`
   - `system_operator`
3. collection policy
   - tenant wrapper / public-read intent / sensitivity / field restriction metadata
4. scoped role
   - AccessGrants-backed tenant/store membership
5. self-scope
   - `users`, `profiles`, `feature_tags(user target)`, `images(profile target)`, `access_grants`
6. public tenant read
   - guest/public access with resolved tenant context

## Role groups at a glance

### Global roles

| Role | Meaning |
|---|---|
| `system_owner` | Highest bypass. Full administrative access. |
| `system_admin` | Full operational/admin access, including users, profiles, and AccessGrants. |
| `system_operator` | Operational access only. Can manage feature, image, and ranking data, but not user/admin records. |

### Scoped roles

| Role | Meaning |
|---|---|
| `tenant_owner` | Tenant-wide administrative access for the linked tenant. |
| `tenant_admin` | Tenant-wide admin access, weaker than owner for some grant decisions. |
| `tenant_manager` | Tenant-wide operational access. |
| `tenant_viewer` | Tenant-wide read-only access. |
| `store_owner` | Store-wide administrative access for the linked store. |
| `store_admin` | Store-wide admin access for the linked store. |
| `store_manager` | Store-wide operational access. |
| `store_viewer` | Store-wide read-only access. |

### Membership / guest

| State | Meaning |
|---|---|
| `guest` | Anonymous request. Public read only works when tenant context is resolved. |
| `member` / `verified` / `premium` | Membership levels stored on `users`. They do not change access by themselves yet. |
| `restricted` | Account status that keeps read access but blocks writes. |
| `suspended` / `banned` | Account statuses that block access broadly. |

## Remaining limitations

| Area | Current limitation |
|---|---|
| Membership levels | Stored on `users`, but not used by access helpers yet. |
| Public tenant resolution | Header/query based. Production hardening still needed. |
| Field-level access | Only `feature_stores` internal fields are restricted today. |
| Image target routing | `reviews` / `menus` / `seats` targets still have edge cases. |
| Feature tag visibility | User-target aggregation is still conservative. |
| Scoped membership UX | Invitation / acceptance flow is not implemented yet. |

## Related docs

- [Public Access](./public-access.md)
- [Scoped Access](./scoped-access.md)
- [Sensitive Fields](./sensitive-fields.md)
- [Role Matrix](./role-matrix.md)
- [Collection Matrix](./collection-matrix.md)
- [Korean Test Manual](./test-manual-ko.md)
- [TODOs](./todos.md)

# Current Tenant Access

This file is a compact runtime summary.
For the full access documentation, see:

- [README](./README.md)
- [Public Access](./public-access.md)
- [Scoped Access](./scoped-access.md)
- [Sensitive Fields](./sensitive-fields.md)
- [Collection Matrix](./collection-matrix.md)

## Runtime summary

| Layer | Current behavior |
|---|---|
| Tenant wrapper | Injects `tenant_id` for tenant-scoped collections and composes tenant-aware access. |
| Shared collections | `genres` and `categories` stay wrapper-excluded. |
| Public tenant read | Guest access requires a resolvable tenant context. |
| Global roles | `system_owner`, `system_admin`, `system_operator` are active in policy helpers. |
| Scoped roles | `AccessGrants` backs tenant/store scoped access. |
| Self scope | `users`, `profiles`, `feature_tags(user target)`, `images(profile target)`, `access_grants` use self-scoped rules. |
| Field-level access | Only `feature_stores` internal fields are operator-only today. |

## Important implementation facts

| Topic | Current code |
|---|---|
| Tenant resolution | Authenticated `req.user.tenant_id` wins; guest context falls back to header/query and slug lookup. |
| `composeAccess` | AND-oriented composition that preserves object where clauses. |
| `publicReadIntent` | `expected` collections are active, but guest read still needs tenant context. |
| `tenantWrapper: 'exclude'` | `genres`, `categories`, and `profiles` remain wrapper-excluded. |
| Scoped resources | `stores`, `menus`, `reviews`, `feature_stores`, `feature_tags`, `images`, ranking, `payments`, `seats`, and related collections are tenant/store scoped. |
| `AccessGrants` | Active grants only, duplicate and escalation checks in `beforeValidate`. |

## Bootstrapping note

`bootstrap: true` still only selects the create branch inside the tenant wrapper.
The current `tenantBootstrapAccess` and `tenantCreateAccess` behavior is the same.


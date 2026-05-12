# Scoped Access

This document covers AccessGrants-backed tenant/store membership.

## AccessGrants schema

| Field | Type | Notes |
|---|---|---|
| `tenant_id` | `text` | Required tenant boundary. |
| `user` | relationship to `users` | Required user owner. |
| `role` | select | Scoped role only. |
| `status` | select | Default `active`. |
| `store` | relationship to `stores` | Required for store roles. |
| `note` | textarea | Optional operator note. |

## Roles

| Role | Scope |
|---|---|
| `tenant_owner` | Tenant-wide admin / owner. |
| `tenant_admin` | Tenant-wide admin. |
| `tenant_manager` | Tenant-wide operations. |
| `tenant_viewer` | Tenant-wide read only. |
| `store_owner` | Store-wide admin / owner. |
| `store_admin` | Store-wide admin. |
| `store_manager` | Store-wide operations. |
| `store_viewer` | Store-wide read only. |

## Grant statuses

| Status | Meaning |
|---|---|
| `active` | Counted by access helpers. |
| `invited` | Stored, but not counted by access helpers. |
| `disabled` | Stored, but ignored by access helpers. |

## Role behavior

| Role group | Read | Create | Update | Delete |
|---|---|---|---|---|
| `tenant_owner` | Tenant scoped | Tenant scoped | Tenant scoped | Tenant scoped |
| `tenant_admin` | Tenant scoped | Tenant scoped | Tenant scoped | Tenant scoped |
| `tenant_manager` | Tenant scoped | Tenant scoped | Tenant scoped | No delete |
| `tenant_viewer` | Tenant scoped | No | No | No |
| `store_owner` | Store scoped | Store scoped | Store scoped | Store scoped |
| `store_admin` | Store scoped | Store scoped | Store scoped | Store scoped |
| `store_manager` | Store scoped | Store scoped | Store scoped | No delete |
| `store_viewer` | Store scoped | No | No | No |

## Tenant/store scoped collections

### Tenant scoped

- `stores`
- `menus`
- `menu-groups`
- `reviews`
- `feature_stores`
- `feature_tags`
- `images`
- `popular-times`
- `store_opening_hours`
- `store_special_hours`
- `store_price_range`
- `ratings`
- `payments`
- `seats`

### Store scoped

- `stores`
- `menus`
- `menu-groups`
- `reviews`
- `feature_stores`
- `popular-times`
- `store_opening_hours`
- `store_special_hours`
- `store_price_range`
- `ratings`
- `payments`
- `seats`

## Grant safety rules

| Rule | Current behavior |
|---|---|
| Disabled grant | Ignored by access helpers. |
| Duplicate grant | Blocked by `(user, tenant_id, role, store)` uniqueness check in `beforeValidate`. |
| Store role without store | Rejected. |
| Tenant role with store set | Rejected. |
| tenant_admin assigning owner roles | Rejected. |
| System roles in grants | Not supported. Use `users.global_roles` instead. |

## Current TODO

| Item | Status |
|---|---|
| Invitation flow | Not implemented. |
| Acceptance flow | Not implemented. |
| Status transition workflow | Not implemented. |
| Grant revocation UX | Not implemented. |
| Admin UI for grants | Not implemented. |


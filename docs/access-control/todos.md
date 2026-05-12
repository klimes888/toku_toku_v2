# Access Control TODOs

This file collects the remaining policy gaps and implementation follow-ups.

| TODO | Status | Priority | Notes |
|---|---|---|---|
| `images` review/menu target store ownership 역추적 | Open | High | Current target-aware policy is still conservative. |
| `feature_tags` user-target aggregate visibility | Open | High | Self-target is covered; broader user-facing visibility is not. |
| `feature_stores` summary field read matrix | Open | High | Raw/debug fields are restricted, but summary-field granularity is still coarse. |
| `AccessGrants` invitation / acceptance flow | Open | High | Grants exist, but invite/accept UX is not implemented. |
| `AccessGrants` status transition workflow | Open | Medium | `active` / `invited` / `disabled` are defined, but transitions are not formalized. |
| `payments` / `seats` data migration confirmation | Open | Medium | Registry and code treat them as scoped resources now; existing data should be validated. |
| Guest tenant resolution hardening | Open | High | Header/query based resolution still needs host/path/domain hardening. |
| Public signup / admin creation strategy for `users` | Open | High | `users.create` is admin-only today. |
| Tenant admin management of tenant users/profiles | Open | Medium | Current policy keeps `users`/`profiles` self-scope plus global admin. |
| Audit log policy | Open | Medium | No audit collection or audit hooks are in place yet. |
| Admin UI for permissions | Open | Medium | No UI exists for managing AccessGrants or global roles. |
| Full field-level access matrix | Open | Medium | Only `feature_stores` internal fields are currently field-restricted. |
| `location-categories` scope decision | Open | Low | Registry marks it tenant-scoped, but it still looks master-like. |


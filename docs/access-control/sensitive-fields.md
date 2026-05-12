# Sensitive Fields

This document covers field-level and target-aware access.

## FeatureStores internal fields

`feature_stores` has collection-level access for scoped/admin users, but the following fields are restricted further:

| Field | Current access | Notes |
|---|---|---|
| `model_name` | `system_operator` only | Internal model metadata. |
| `feature_scores[].evidence` | `system_operator` only | Raw evidence text. |
| `input_snapshot` | `system_operator` only | Input payload snapshot. |
| `raw_ai_response` | `system_operator` only | Raw model response. |
| `error_message` | `system_operator` only | Debug / error trail. |

Summary fields such as `summary`, `recommendation_copy`, `overall_score`, and `confidence_score` remain collection-level controlled.

## FeatureTags target-aware access

`feature_tags.target` is polymorphic and currently behaves as follows:

| Target | Read | Write | Notes |
|---|---|---|---|
| `stores` | Tenant/store scoped | Tenant/store scoped | Operational / store-facing tags. |
| `users` | Self only | Self only | Personalization tags. Global admin/operator can bypass. |

Current code is conservative for user-target aggregation. Tenant/store admins do not automatically get broad visibility into other users' tags.

## Images target-aware access

`images.target` is polymorphic and currently behaves as follows:

| Target | Read | Write | Notes |
|---|---|---|---|
| `stores` | Tenant-context public read + tenant/store scoped access | Tenant/store scoped access | Public store images are the main public surface. |
| `reviews` | Tenant-context public read + tenant/store scoped access | Tenant/store scoped access | Review images are treated as public content. |
| `menus` | Tenant-context public read + tenant/store scoped access | Tenant/store scoped access | Menu images are treated as public content. |
| `profiles` | Self only | Self only | Private profile images. |
| `seats` | Tenant/store scoped | Tenant/store scoped | Operational / internal seating images. |

## Current TODO

| Item | Status |
|---|---|
| `images` review/menu target store ownership 역추적 | TODO |
| `feature_tags` user-target aggregate visibility | TODO |
| `feature_stores` summary field read matrix | TODO |
| Field-level access beyond `feature_stores` | Not implemented |


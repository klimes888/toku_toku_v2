import { describe, expect, it } from 'vitest'

import {
  PERMISSION_ACTIONS,
  PERMISSION_RESOURCES,
  toPermission,
} from '../permissions'
import {
  DEFAULT_ROLE_DEFINITIONS,
  getAuthorityLevelRank,
} from '../permission-catalog'

describe('permissions', () => {
  it('defines the core action set including admin ui access', () => {
    expect(PERMISSION_ACTIONS).toEqual([
      'read',
      'create',
      'update',
      'delete',
      'admin_ui_access',
    ])
  })

  it('builds resource.action permission strings', () => {
    expect(PERMISSION_RESOURCES).toContain('stores')
    expect(toPermission('stores', 'admin_ui_access')).toBe(
      'stores.admin_ui_access',
    )
    expect(toPermission('reviews', 'update')).toBe('reviews.update')
  })

  it('defines lower numeric rank as higher role level', () => {
    expect(getAuthorityLevelRank('owner')).toBe(1)
    expect(getAuthorityLevelRank('admin')).toBe(2)
    expect(getAuthorityLevelRank('manager')).toBe(3)
    expect(getAuthorityLevelRank('viewer')).toBe(4)

    expect(
      DEFAULT_ROLE_DEFINITIONS.find((role) => role.key === 'tenant_admin')?.rank,
    ).toBe(2)
    expect(
      DEFAULT_ROLE_DEFINITIONS.find((role) => role.key === 'store_viewer')?.rank,
    ).toBe(4)
  })
})

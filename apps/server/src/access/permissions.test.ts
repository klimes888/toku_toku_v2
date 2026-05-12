import { describe, expect, it } from 'vitest'

import {
  PERMISSION_ACTIONS,
  PERMISSION_RESOURCES,
  toPermission,
} from './permissions'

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
})


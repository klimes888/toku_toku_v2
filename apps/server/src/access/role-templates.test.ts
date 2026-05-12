import { describe, expect, it } from 'vitest'

import { getAdminRoleTemplates } from './role-templates'

describe('role templates', () => {
  it('exposes UI-facing system and scoped admin templates', () => {
    const systemTemplates = getAdminRoleTemplates('system')
    expect(systemTemplates.map((template) => template.key)).toContain(
      'system_store_admin',
    )

    const tenantTemplates = getAdminRoleTemplates('tenant')
    expect(tenantTemplates.map((template) => template.key)).toContain(
      'tenant_review_admin',
    )

    const storeTemplates = getAdminRoleTemplates('store')
    expect(storeTemplates.map((template) => template.key)).toContain(
      'store_admin',
    )
  })

  it('includes admin ui access in selectable templates', () => {
    const [template] = getAdminRoleTemplates('store').filter(
      (item) => item.key === 'store_admin',
    )

    expect(template?.permissions).toContain('stores.admin_ui_access')
    expect(template?.permissions).toContain('menus.admin_ui_access')
  })
})


import { describe, expect, it } from 'vitest'

import { Users } from './index'

const adminAccess = Users.access?.admin

describe('Users admin access', () => {
  it('allows Payload admin only for staff and system accounts', async () => {
    expect(
      adminAccess?.({
        req: {
          user: {
            account_type: 'staff',
          },
        },
      } as never),
    ).toBe(true)

    expect(
      adminAccess?.({
        req: {
          user: {
            account_type: 'system',
          },
        },
      } as never),
    ).toBe(true)

    expect(
      adminAccess?.({
        req: {
          user: {
            account_type: 'consumer',
          },
        },
      } as never),
    ).toBe(false)
  })
})

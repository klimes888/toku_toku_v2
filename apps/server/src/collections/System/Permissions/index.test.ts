import { describe, expect, it } from 'vitest'

import { Permissions } from './index'

const readAccess = Permissions.access?.read
const createAccess = Permissions.access?.create
const updateAccess = Permissions.access?.update
const deleteAccess = Permissions.access?.delete

describe('Permissions collection access', () => {
  it('allows staff and system users to read permission catalog entries', () => {
    expect(
      readAccess?.({
        req: {
          user: {
            account_type: 'staff',
          },
        },
      } as never),
    ).toBe(true)

    expect(
      readAccess?.({
        req: {
          user: {
            account_type: 'system',
          },
        },
      } as never),
    ).toBe(true)

    expect(
      readAccess?.({
        req: {
          user: {
            account_type: 'consumer',
          },
        },
      } as never),
    ).toBe(false)
  })

  it('keeps write access limited to system admin', async () => {
    await expect(
      createAccess?.({ req: { user: { account_type: 'staff' } } } as never),
    ).resolves.toBe(false)
    await expect(
      updateAccess?.({ req: { user: { account_type: 'system' } } } as never),
    ).resolves.toBe(false)
    await expect(
      deleteAccess?.({ req: { user: { account_type: 'consumer' } } } as never),
    ).resolves.toBe(false)
  })
})

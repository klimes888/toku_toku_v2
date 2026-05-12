import { describe, expect, it } from 'vitest'

import { featureStoreInternalFieldAccess } from '../field-access'

describe('field access helpers', () => {
  it('allows feature_stores internal fields only for system operator and above', async () => {
    await expect(
      featureStoreInternalFieldAccess({
        req: {},
      } as never),
    ).resolves.toBe(false)

    await expect(
      featureStoreInternalFieldAccess({
        req: {
          user: {
            id: 'operator-1',
            global_roles: ['system_operator'],
          },
        },
      } as never),
    ).resolves.toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import type { Field, FieldAccess } from 'payload'

import { FeatureStores } from './index'

type AccessibleField = Field & {
  access?: {
    read?: FieldAccess
  }
}

function findField(name: string): AccessibleField | undefined {
  return FeatureStores.fields.find(
    (field) => 'name' in field && field.name === name,
  ) as AccessibleField | undefined
}

describe('FeatureStores field access', () => {
  it('protects internal AI/debug fields behind system operator access', async () => {
    const rawAIResponseField = findField('raw_ai_response')
    const inputSnapshotField = findField('input_snapshot')
    const errorMessageField = findField('error_message')

    expect(rawAIResponseField).toBeDefined()
    expect(inputSnapshotField).toBeDefined()
    expect(errorMessageField).toBeDefined()

    await expect(
      rawAIResponseField?.access?.read?.({
        req: {},
      } as never),
    ).resolves.toBe(false)

    await expect(
      inputSnapshotField?.access?.read?.({
        req: {
          user: {
            global_roles: ['system_operator'],
          },
        },
      } as never),
    ).resolves.toBe(true)
  })
})

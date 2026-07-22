import { createHash } from 'node:crypto'

import type { MergedStoreSeedUnit } from '@/lib/importers/stores'

export const SYSTEM_TENANT_ID = 'system'

const TENANT_KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const TENANT_KEY_LENGTH = 10

function normalizeText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null
}

function buildOpaqueTenantKey(seed: string): string {
  const digest = createHash('sha256').update(seed).digest()
  let output = ''

  for (let index = 0; output.length < TENANT_KEY_LENGTH; index += 1) {
    const byte = digest[index % digest.length] ?? 0
    output += TENANT_KEY_ALPHABET[byte % TENANT_KEY_ALPHABET.length]
  }

  return output
}

export function buildStoreTenantId(unit: MergedStoreSeedUnit): string {
  const seed =
    normalizeText(unit.store.slug) ??
    normalizeText(unit.store.name.ja) ??
    normalizeText(unit.store.name.en) ??
    normalizeText(unit.store.name.ko) ??
    normalizeText(unit.store.address.ja?.street_address) ??
    normalizeText(unit.store.address.en?.street_address) ??
    'store-seed'

  return buildOpaqueTenantKey(`store-tenant:${seed}`)
}

export function buildTenantSlug(tenantId: string): string {
  return tenantId.toLowerCase()
}

export function buildTenantPresentTitle(unit: MergedStoreSeedUnit): string {
  return (
    normalizeText(unit.store.name.ja) ??
    normalizeText(unit.store.name.en) ??
    normalizeText(unit.store.name.ko) ??
    unit.store.slug
  )
}

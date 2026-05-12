export const SYSTEM_TENANT_ID = 'system'

export const DUMMY_TENANT_IDS = Array.from(
  { length: 20 },
  (_, index) => `tenant-${String(index + 1).padStart(2, '0')}`,
)

function hashString(value: string): number {
  let hash = 0

  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }

  return hash
}

export function pickDummyTenantId(seedKey: string): string {
  const tenantId = DUMMY_TENANT_IDS[hashString(seedKey) % DUMMY_TENANT_IDS.length]

  if (!tenantId) {
    throw new Error('No dummy tenant IDs configured.')
  }

  return tenantId
}

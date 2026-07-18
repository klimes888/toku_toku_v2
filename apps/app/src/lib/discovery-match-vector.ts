export function normalizeMatchVector(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null

  const out: Record<string, number> = {}
  for (const [key, rawValue] of Object.entries(value)) {
    const normalizedKey = key.trim().toLowerCase()
    const score =
      typeof rawValue === 'number'
        ? rawValue
        : typeof rawValue === 'string'
          ? Number(rawValue)
          : NaN

    if (!normalizedKey || !Number.isFinite(score) || score <= 0) continue
    out[normalizedKey] = Math.max(0, Math.min(1, score))
  }

  return Object.keys(out).length > 0 ? out : null
}

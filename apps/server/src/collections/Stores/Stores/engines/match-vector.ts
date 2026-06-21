import type { FeatureStore, FeatureUser } from '@/payload-types'

type NumericVector = Record<string, number>

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeVector(value: unknown): NumericVector {
  if (!isRecord(value)) return {}

  const out: NumericVector = {}
  for (const [rawKey, rawValue] of Object.entries(value)) {
    const key = rawKey.trim().toLowerCase()
    const score = Number(rawValue)
    if (!key || !Number.isFinite(score) || score <= 0) continue
    out[key] = clamp(score, 0, 1)
  }
  return out
}

export function getFeatureUserMatchVector(
  featureUser: Pick<FeatureUser, 'match_vector'> | null | undefined,
) {
  return normalizeVector(featureUser?.match_vector)
}

export function getFeatureStoreMatchVector(
  featureStore: Pick<FeatureStore, 'match_vector'> | null | undefined,
) {
  return normalizeVector(featureStore?.match_vector)
}

export function calculateStoreMatchScore(args: {
  userVector: NumericVector
  storeVector: NumericVector
}): number | null {
  console.log('userVector -->', args.userVector)
  console.log('storeVector -->', args.storeVector)
  const userEntries = Object.entries(args.userVector)
  if (userEntries.length === 0) return null

  let matchedWeight = 0
  let totalWeight = 0

  for (const [key, userScore] of userEntries) {
    if (!Number.isFinite(userScore) || userScore <= 0) continue
    totalWeight += userScore
    const storeScore = args.storeVector[key] ?? 0
    matchedWeight += userScore * storeScore
  }

  if (totalWeight <= 0) return null
  return roundToTwo(clamp((matchedWeight / totalWeight) * 100, 0, 100))
}

import type { FeatureStore, FeatureUser } from '@/payload-types'

type NumericVector = Record<string, number>

const EXPLORATION_TOP_K = 20
const EXPLORATION_MAX_BOOST = 4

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

function getTokyoDayKey(now: Date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

function hashString(input: string) {
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function getDailyJitter(args: { userSeed: string; storeId: string; dayKey: string }) {
  const hash = hashString(`${args.userSeed}:${args.storeId}:${args.dayKey}`)
  return (hash % 10000) / 10000
}

export function rankStoresForMatchDiscovery(args: {
  baseScores: Map<string, number>
  ids: Array<number | string>
  userSeed: string
  now?: Date
}) {
  const dayKey = getTokyoDayKey(args.now)
  const ranked = [...args.ids]
    .map((id) => ({
      id: String(id),
      baseScore: args.baseScores.get(String(id)) ?? -1,
    }))
    .sort((left, right) => {
      if (right.baseScore !== left.baseScore) {
        return right.baseScore - left.baseScore
      }
      return Number(left.id) - Number(right.id)
    })

  const topCandidates = ranked.filter((item) => item.baseScore >= 0).slice(0, EXPLORATION_TOP_K)
  const explorationScoreById = new Map<string, number>()

  topCandidates.forEach((candidate, index) => {
    const rankWeight = 1 - index / Math.max(1, EXPLORATION_TOP_K)
    const jitter = getDailyJitter({
      userSeed: args.userSeed,
      storeId: candidate.id,
      dayKey,
    })
    const centeredJitter = jitter - 0.5
    const explorationBoost = centeredJitter * EXPLORATION_MAX_BOOST * rankWeight
    explorationScoreById.set(
      candidate.id,
      roundToTwo(candidate.baseScore + explorationBoost),
    )
  })

  const sorted = [...ranked].sort((left, right) => {
    const leftFinal = explorationScoreById.get(left.id) ?? left.baseScore
    const rightFinal = explorationScoreById.get(right.id) ?? right.baseScore
    if (rightFinal !== leftFinal) return rightFinal - leftFinal
    if (right.baseScore !== left.baseScore) return right.baseScore - left.baseScore
    return Number(left.id) - Number(right.id)
  })

  return {
    ids: sorted.map((item) => item.id),
    explorationScoreById,
  }
}

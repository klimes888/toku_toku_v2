export type FeatureScoreItem = {
  type: string
  value: string
  score: number
  negative_score?: number
  weight?: number
  confidence_score?: number
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100
}

export function buildMatchVectorFromFeatureScores(
  featureScores: FeatureScoreItem[],
): Record<string, number> {
  const matchVector: Record<string, number> = {}

  for (const item of featureScores) {
    if (!item?.type || !item?.value) continue
    const score = typeof item.score === 'number' ? item.score : 0
    if (score <= 0) continue

    // Minimal normalize (phase-1): score -> [0,1]
    // TODO(phase-2): incorporate negative_score (signed vector)
    // TODO(phase-2): incorporate weight and confidence_score
    const normalized = roundToTwo(clamp(score / 10, 0, 1))
    matchVector[`${item.type}:${item.value}`.toLowerCase()] = normalized
  }

  return matchVector
}

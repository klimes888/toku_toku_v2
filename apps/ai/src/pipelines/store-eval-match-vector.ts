import type { FeatureTagEvalItem, StoreEvalOutput } from '../types/store-eval.types'

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100
}

function buildKey(item: Pick<FeatureTagEvalItem, 'type' | 'value'>) {
  return `${item.type}:${item.value}`
}

function mergeMax(next: Record<string, number>, key: string, value: number) {
  const prev = next[key]
  if (typeof prev !== 'number' || value > prev) {
    next[key] = value
  }
}

export function buildMatchVectorFromStoreEvalOutput(
  output: StoreEvalOutput,
): Record<string, number> {
  const derivedCoreTags: FeatureTagEvalItem[] = [
    {
      confidence_score: output.core_scores.quiet_drinking.confidence_score,
      evidence: output.core_scores.quiet_drinking.evidence,
      negative_score: Math.max(0, 10 - output.core_scores.quiet_drinking.score),
      reason: output.core_scores.quiet_drinking.reason,
      score: output.core_scores.quiet_drinking.score,
      source: 'ai',
      type: 'mood',
      value: 'quiet',
      weight: 1,
    },
    {
      confidence_score: output.core_scores.solo_drinking.confidence_score,
      evidence: output.core_scores.solo_drinking.evidence,
      negative_score: Math.max(0, 10 - output.core_scores.solo_drinking.score),
      reason: output.core_scores.solo_drinking.reason,
      score: output.core_scores.solo_drinking.score,
      source: 'ai',
      type: 'purpose',
      value: 'drink_alone',
      weight: 1,
    },
    {
      confidence_score: output.core_scores.small_talk.confidence_score,
      evidence: output.core_scores.small_talk.evidence,
      negative_score: Math.max(0, 10 - output.core_scores.small_talk.score),
      reason: output.core_scores.small_talk.reason,
      score: output.core_scores.small_talk.score,
      source: 'ai',
      type: 'purpose',
      value: 'just_talk',
      weight: 1,
    },
    {
      confidence_score: output.core_scores.opposite_sex_talk.confidence_score,
      evidence: output.core_scores.opposite_sex_talk.evidence,
      negative_score: Math.max(0, 10 - output.core_scores.opposite_sex_talk.score),
      reason: output.core_scores.opposite_sex_talk.reason,
      score: output.core_scores.opposite_sex_talk.score,
      source: 'ai',
      type: 'purpose',
      value: 'opposite_sex_talk',
      weight: 1,
    },
    {
      confidence_score: output.core_scores.value_for_money.confidence_score,
      evidence: output.core_scores.value_for_money.evidence,
      negative_score: Math.max(0, 10 - output.core_scores.value_for_money.score),
      reason: output.core_scores.value_for_money.reason,
      score: output.core_scores.value_for_money.score,
      source: 'ai',
      type: 'budget',
      value: 'reasonable_price',
      weight: 1,
    },
  ]

  const all: FeatureTagEvalItem[] = [
    ...derivedCoreTags,
    ...(output.age_group_popularity ?? []),
    ...(output.nationality_popularity ?? []),
    ...(output.gender_group_popularity ?? []),
    ...(output.filter_tags ?? []),
  ]

  const next: Record<string, number> = {}
  for (const item of all) {
    if (!item?.type || !item?.value) continue
    const key = buildKey(item)
    const score = typeof item.score === 'number' ? item.score : 0
    if (score <= 0) continue
    const normalized = roundToTwo(clamp(score / 10, 0, 1))
    mergeMax(next, key, normalized)
  }

  return next
}

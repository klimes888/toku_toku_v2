'use client'

import {
  FEATURE_COMBINATION_COPY_RULES,
  FEATURE_SINGLE_COPY_RULES,
} from './feature-copy-rules-text'

export type LocalizedText = { ko: string; ja: string; en: string }

export type FeatureScoreInput = {
  type:
    | 'drink'
    | 'food'
    | 'mood'
    | 'purpose'
    | 'store_type'
    | 'age_group'
    | 'budget'
    | 'nationality'
    | 'gender_group'
    | 'companions'
    | 'accessibility'
  value: string
  // Can be 0-10 or 0-100; normalized inside.
  score: number
  // 0-1
  confidence_score?: number | null
}

export type GeneratedFeatureInsight = {
  id: string
  type: FeatureScoreInput['type']
  key: string // `${type}:${value}` or synthesized id-like key for combinations
  title: LocalizedText
  description: LocalizedText
  score: number // 0-100
  confidenceScore: number // 0-1
  sourceFeatureKeys: string[]
  tone: 'positive' | 'neutral' | 'warning'
  // Optional for future UI
  userScore?: number
  storeScore?: number
}

export type SingleFeatureRule = {
  id: string
  type: FeatureScoreInput['type']
  value: string
  minScore10: number
  tone: GeneratedFeatureInsight['tone']
  title: LocalizedText
  description: LocalizedText
}

export type CombinationFeatureRule = {
  id: string
  // Combination rules win over single rules when matched.
  requires: Array<{
    type: FeatureScoreInput['type']
    value: string
    minScore10: number
  }>
  tone: GeneratedFeatureInsight['tone']
  title: LocalizedText
  description: LocalizedText
}

function toKey(type: FeatureScoreInput['type'], value: string) {
  return `${type}:${value}`
}

function normalizeScoreTo100(score: number) {
  // Heuristic: treat <= 10.0 as 10-scale, otherwise 100-scale.
  if (Number.isFinite(score) && score <= 10)
    return Math.max(0, Math.min(100, score * 10))
  return Math.max(0, Math.min(100, score))
}

function normalizeScoreTo10(score: number) {
  const s100 = normalizeScoreTo100(score)
  return s100 / 10
}

function normalizeConfidence(confidence?: number | null) {
  const c = typeof confidence === 'number' ? confidence : 1
  return Math.max(0, Math.min(1, c))
}

function avg(nums: number[]) {
  if (!nums.length) return 0
  return nums.reduce((a, b) => a + b, 0) / nums.length
}

export function generateFeatureInsights(
  inputs: FeatureScoreInput[],
  opts?: {
    maxItems?: number
    minScore10?: number
    minConfidence?: number
  },
) {
  const maxItems = opts?.maxItems ?? 6
  const minScore10 = opts?.minScore10 ?? 5
  const minConfidence = opts?.minConfidence ?? 0.3

  const normalized = inputs
    .map((it) => {
      const key = toKey(it.type, it.value)
      const score10 = normalizeScoreTo10(it.score)
      const score100 = normalizeScoreTo100(it.score)
      const conf = normalizeConfidence(it.confidence_score)
      return { ...it, key, score10, score100, conf }
    })
    .filter((it) => it.score10 >= minScore10 && it.conf >= minConfidence)

  if (!normalized.length) return [] as GeneratedFeatureInsight[]

  const byKey = new Map<string, (typeof normalized)[number]>()
  for (const it of normalized) {
    // If duplicates, keep the higher score then confidence.
    const prev = byKey.get(it.key)
    if (!prev) byKey.set(it.key, it)
    else if (it.score100 > prev.score100) byKey.set(it.key, it)
    else if (it.score100 === prev.score100 && it.conf > prev.conf)
      byKey.set(it.key, it)
  }

  const consumed = new Set<string>()
  const out: Array<GeneratedFeatureInsight & { _combo: boolean }> = []

  // 1) Combination rules first
  for (const rule of FEATURE_COMBINATION_COPY_RULES) {
    const matched = rule.requires
      .map((r) => {
        const key = toKey(r.type, r.value)
        const found = byKey.get(key)
        if (!found) return null
        if (found.score10 < r.minScore10) return null
        if (consumed.has(key)) return null
        return found
      })
      .filter(Boolean) as (typeof normalized)[number][]

    if (matched.length !== rule.requires.length) continue

    const score = Math.round(avg(matched.map((m) => m.score100)))
    const confidenceScore = avg(matched.map((m) => m.conf))
    const sourceFeatureKeys = matched.map((m) => m.key)

    for (const k of sourceFeatureKeys) consumed.add(k)

    out.push({
      id: rule.id,
      type: rule.requires[0]!.type,
      key: rule.id,
      title: rule.title,
      description: rule.description,
      score,
      confidenceScore,
      sourceFeatureKeys,
      tone: rule.tone,
      _combo: true,
    })
  }

  // 2) Single rules for remaining features
  for (const rule of FEATURE_SINGLE_COPY_RULES) {
    const key = toKey(rule.type, rule.value)
    if (consumed.has(key)) continue
    const found = byKey.get(key)
    if (!found) continue
    if (found.score10 < rule.minScore10) continue

    out.push({
      id: rule.id,
      type: rule.type,
      key,
      title: rule.title,
      description: rule.description,
      score: Math.round(found.score100),
      confidenceScore: found.conf,
      sourceFeatureKeys: [key],
      tone: rule.tone,
      _combo: false,
    })
  }

  // Sort:
  // 1) combos first
  // 2) score desc
  // 3) confidence desc
  out.sort((a, b) => {
    if (a._combo !== b._combo) return a._combo ? -1 : 1
    if (a.score !== b.score) return b.score - a.score
    if (a.confidenceScore !== b.confidenceScore)
      return b.confidenceScore - a.confidenceScore
    return a.id.localeCompare(b.id)
  })

  return out.slice(0, maxItems).map(({ _combo, ...rest }) => rest)
}

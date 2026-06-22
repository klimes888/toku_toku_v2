import type { AppLocale } from '@/i18n/locales'
import { generateFeatureInsights } from '@/lib/features/feature-copy-rules'
import { getFeatureTagLabel } from '@/lib/features/feature-tags-lang'
import type {
  FeatureInsight,
  MatchingCategoryScore,
  MatchingRadarPoint,
  StoreDetailMatchingModel,
} from '@/components/organisms/store-detail-matching-tab'
import type { FeatureStore, FeatureUser, Store } from '@/types/api'
import { featureMatchDescription } from './features/feature-tags-mapper-lang'

type LocalizedText = { ko: string; ja: string; en: string }
type FeatureScoreRow = {
  confidence_score?: number | null
  negative_score?: number | null
  reason?: string | null
  score?: number | null
  type?: string | null
  value?: string | null
  weight?: number | null
}

type RelationalList<T> =
  | Array<number | T>
  | {
      docs?: Array<number | T>
    }
  | null
  | undefined

const FEATURE_TYPES = [
  'drink',
  'food',
  'mood',
  'purpose',
  'budget',
  'companions',
  'store_type',
  'age_group',
  'nationality',
  'gender_group',
] as const

const CATEGORY_LABELS: Record<string, LocalizedText> = {
  age_group: { ko: '연령대', ja: '年代', en: 'Age Group' },
  budget: { ko: '예산', ja: '予算', en: 'Budget' },
  companions: { ko: '동행', ja: '同行者', en: 'Companions' },
  drink: { ko: '주류', ja: 'ドリンク', en: 'Drink' },
  food: { ko: '음식', ja: 'フード', en: 'Food' },
  gender_group: { ko: '성별 구성', ja: '性別構成', en: 'Gender Mix' },
  mood: { ko: '분위기', ja: '雰囲気', en: 'Mood' },
  nationality: { ko: '국적 성향', ja: '国籍傾向', en: 'Nationality' },
  purpose: { ko: '방문 목적', ja: '利用目的', en: 'Purpose' },
  store_type: { ko: '업종', ja: '業態', en: 'Store Type' },
}

const FEATURE_STORE_STATUS_ORDER: Record<string, number> = {
  approved: 0,
  analyzed: 1,
  draft: 2,
  analyzing: 3,
  rejected: 4,
  failed: 5,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  return ''
}

function toLocalizedText(value: unknown, fallback = ''): LocalizedText {
  const fallbackText = fallback.trim()

  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    const text = cleanText(value) || fallbackText
    return { ko: text, ja: text, en: text }
  }

  if (isRecord(value)) {
    const ko = cleanText(value.ko) || fallbackText
    const ja = cleanText(value.ja) || ko || fallbackText
    const en = cleanText(value.en) || ko || ja || fallbackText
    const base = ko || ja || en || fallbackText
    return {
      ko: ko || base,
      ja: ja || base,
      en: en || base,
    }
  }

  return { ko: fallbackText, ja: fallbackText, en: fallbackText }
}

export function pickText(locale: AppLocale, text: LocalizedText | undefined) {
  if (!text) return ''
  return text[locale] || text.ko || text.ja || text.en || ''
}

function relationDocs<T>(relation?: RelationalList<T>): T[] {
  if (!relation) return []
  const items = Array.isArray(relation) ? relation : (relation.docs ?? [])
  return items.filter((doc): doc is T => isRecord(doc))
}

function normalizePercent(value?: number | null) {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0
  return Math.max(0, Math.min(100, value <= 1 ? value * 100 : value))
}

function normalizeTenScale(value?: number | null) {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0
  return Math.max(0, Math.min(100, value * 10))
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function roundToTwo(value: number) {
  return Math.round(value * 100) / 100
}

function normalizeKey(type: string, value: string) {
  return `${type}:${value}`.toLowerCase()
}

function vectorFromScores(scores: FeatureScoreRow[] | null | undefined) {
  const out: Record<string, number> = {}
  for (const item of scores ?? []) {
    const type = cleanText(item?.type)
    const value = cleanText(item?.value)
    const score = typeof item?.score === 'number' ? item.score : 0
    if (!type || !value || score <= 0) continue
    out[normalizeKey(type, value)] = clamp(score / 10, 0, 1)
  }
  return out
}

function normalizeVector(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {}

  const out: Record<string, number> = {}
  for (const [rawKey, rawValue] of Object.entries(value)) {
    const key = rawKey.trim().toLowerCase()
    const score = Number(rawValue)
    if (!key || !Number.isFinite(score) || score <= 0) continue
    out[key] = clamp(score, 0, 1)
  }
  return out
}

function getFeatureStore(store: Store): FeatureStore | null {
  const docs = relationDocs<FeatureStore>(store.feature_stores)
  if (!docs.length) return null

  return (
    [...docs].sort((a, b) => {
      const left = FEATURE_STORE_STATUS_ORDER[a.status] ?? 99
      const right = FEATURE_STORE_STATUS_ORDER[b.status] ?? 99
      if (left !== right) return left - right
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    })[0] ?? null
  )
}

function featureLabel(key: string): LocalizedText {
  const normalized = key.trim().toLowerCase()
  return {
    ko: getFeatureTagLabel(normalized, 'ko'),
    ja: getFeatureTagLabel(normalized, 'ja'),
    en: getFeatureTagLabel(normalized, 'en'),
  }
}

function buildStoreInsights(
  featureStore: FeatureStore | null,
  locale: AppLocale,
): FeatureInsight[] {
  if (!featureStore) return []

  const generated = generateFeatureInsights(
    (featureStore.feature_scores ?? []) as any,
    { maxItems: 6 },
  )
  if (generated.length) return generated

  return (featureStore.strong_features ?? [])
    .map((feature, idx) => {
      const title = toLocalizedText(feature.label, feature.value)
      const text = pickText(locale, title) || feature.value
      if (!text) return null
      return {
        id: feature.id || `${feature.type}:${feature.value}:${idx}`,
        key: `${feature.type}:${feature.value}`,
        title,
        description: title,
        score: normalizePercent(feature.score ?? 0),
        confidenceScore: 0.6,
      }
    })
    .filter(Boolean) as FeatureInsight[]
}

function buildAudienceInsights(
  insights: FeatureInsight[],
  locale: AppLocale,
): FeatureInsight[] {
  const preferredTypes = [
    'purpose',
    'drink',
    'mood',
    'food',
    'budget',
    'companions',
  ]
  const out: FeatureInsight[] = []

  for (const type of preferredTypes) {
    const found = insights.find((insight) => insight.key.startsWith(`${type}:`))
    if (!found) continue
    out.push(found)
  }

  if (out.length >= 4) return out.slice(0, 4)
  for (const insight of insights) {
    if (out.some((item) => item.key === insight.key)) continue
    out.push(insight)
    if (out.length >= 4) break
  }

  return out.slice(0, 4).map((insight) => ({
    ...insight,
    title:
      insight.title ||
      toLocalizedText(insight.key, pickText(locale, insight.title)),
  }))
}

function calculateMatchRate(args: {
  storeVector: Record<string, number>
  userVector: Record<string, number>
}) {
  const userEntries = Object.entries(args.userVector)
  if (!userEntries.length) return null

  let matchedWeight = 0
  let totalWeight = 0

  for (const [key, userScore] of userEntries) {
    if (!Number.isFinite(userScore) || userScore <= 0) continue
    totalWeight += userScore
    matchedWeight += userScore * (args.storeVector[key] ?? 0)
  }

  if (totalWeight <= 0) return null
  return roundToTwo(clamp((matchedWeight / totalWeight) * 100, 0, 100))
}

function buildCategoryScores(args: {
  storeVector: Record<string, number>
  userScores: FeatureScoreRow[]
}): MatchingCategoryScore[] {
  const out: MatchingCategoryScore[] = []
  const byType = new Map<string, FeatureScoreRow[]>()

  for (const score of args.userScores) {
    const type = cleanText(score.type)
    if (!type) continue
    const list = byType.get(type) ?? []
    list.push(score)
    byType.set(type, list)
  }

  for (const type of FEATURE_TYPES) {
    const userTypeScores = byType.get(type) ?? []
    if (!userTypeScores.length) continue

    const totalWeight = userTypeScores.reduce((sum, row) => {
      const score = typeof row.score === 'number' ? row.score : 0
      return sum + clamp(score, 0, 10)
    }, 0)
    if (totalWeight <= 0) continue

    const matchWeight = userTypeScores.reduce((sum, row) => {
      const score = typeof row.score === 'number' ? row.score : 0
      const key = normalizeKey(cleanText(row.type), cleanText(row.value))
      return sum + clamp(score, 0, 10) * (args.storeVector[key] ?? 0)
    }, 0)

    out.push({
      key: type,
      label: CATEGORY_LABELS[type] ?? toLocalizedText(type, type),
      score: roundToTwo(clamp((matchWeight / totalWeight) * 100, 0, 100)),
    })
  }

  return out.sort((left, right) => right.score - left.score)
}

function buildRadarData(args: {
  storeVector: Record<string, number>
  userVector: Record<string, number>
}): MatchingRadarPoint[] {
  const keys = [
    ...new Set([
      ...Object.keys(args.userVector),
      ...Object.keys(args.storeVector),
    ]),
  ]
  const ranked = keys
    .map((key) => ({
      key,
      score: Math.max(args.userVector[key] ?? 0, args.storeVector[key] ?? 0),
    }))
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 6)

  return ranked.map((item) => ({
    key: item.key,
    label: featureLabel(item.key),
    user: roundToTwo(clamp((args.userVector[item.key] ?? 0) * 100, 0, 100)),
    store: roundToTwo(clamp((args.storeVector[item.key] ?? 0) * 100, 0, 100)),
  }))
}

function buildMatchedFeatures(args: {
  storeVector: Record<string, number>
  userVector: Record<string, number>
  storeConfidence: Record<string, number>
  userConfidence: Record<string, number>
  locale: AppLocale
}): FeatureInsight[] {
  const keys = Object.keys(args.userVector)
    .filter((key) => (args.storeVector[key] ?? 0) > 0)
    .map((key) => {
      const userScore = args.userVector[key] ?? 0
      const storeScore = args.storeVector[key] ?? 0
      return {
        key,
        userScore,
        storeScore,
        score: userScore * storeScore,
      }
    })
    .filter((item) => item.score > 0.12)
    .sort((left, right) => right.score - left.score)
    .slice(0, 6)

  return keys.map((item) => {
    const label = featureLabel(item.key)

    const description = featureMatchDescription(item.key, args.locale, label)
    const confidence = Math.max(
      args.userConfidence[item.key] ?? 0,
      args.storeConfidence[item.key] ?? 0,
    )
    return {
      id: item.key,
      key: item.key,
      title: label,
      description,
      score: roundToTwo(item.score * 100),
      confidenceScore: confidence,
      userScore: roundToTwo(item.userScore * 100),
      storeScore: roundToTwo(item.storeScore * 100),
      tone: 'positive',
    }
  })
}

function buildMismatchFeatures(args: {
  storeVector: Record<string, number>
  userVector: Record<string, number>
  userConfidence: Record<string, number>
}): FeatureInsight[] {
  const keys = Object.keys(args.userVector)
    .map((key) => {
      const userScore = args.userVector[key] ?? 0
      const storeScore = args.storeVector[key] ?? 0
      return {
        key,
        userScore,
        storeScore,
        gap: userScore * (1 - storeScore),
      }
    })
    .filter((item) => item.userScore >= 0.35 && item.storeScore <= 0.6)
    .sort((left, right) => right.gap - left.gap)
    .slice(0, 6)

  return keys.map((item) => {
    const label = featureLabel(item.key)
    return {
      id: item.key,
      key: item.key,
      title: label,
      description: {
        ko: `${label.ko}는 유저 취향은 강하지만 이 매장에서는 약해요.`,
        ja: `${label.ja}は好みとしては強いですが、この店では弱めです。`,
        en: `${label.en} is strong in your preference, but weak at this store.`,
      },
      score: roundToTwo(item.gap * 100),
      confidenceScore: args.userConfidence[item.key] ?? 0,
      userScore: roundToTwo(item.userScore * 100),
      storeScore: roundToTwo(item.storeScore * 100),
      tone: 'warning',
    }
  })
}

function buildConfidenceMap(scores: FeatureScoreRow[] | null | undefined) {
  const out: Record<string, number> = {}
  for (const item of scores ?? []) {
    const type = cleanText(item.type)
    const value = cleanText(item.value)
    const key = normalizeKey(type, value)
    if (!key) continue
    const score =
      typeof item.confidence_score === 'number' ? item.confidence_score : 0
    out[key] = clamp(score, 0, 1)
  }
  return out
}

function buildPersonalReasons(
  locale: AppLocale,
  matchedFeatures: FeatureInsight[],
  fallbackInsights: FeatureInsight[],
) {
  const source = matchedFeatures.length ? matchedFeatures : fallbackInsights
  return source
    .slice(0, 3)
    .map(
      (item) =>
        pickText(locale, item.description) || pickText(locale, item.title),
    )
    .filter(Boolean)
}

function buildMatchSummary(args: {
  featureStore: FeatureStore | null
  featureUser: FeatureUser | null
  matchRate: number | null
}) {
  const fallbackStoreScore =
    args.featureStore?.overall_score != null
      ? normalizeTenScale(args.featureStore.overall_score)
      : 0
  const ratingFallback = fallbackStoreScore || 0
  const matchRate = args.matchRate ?? ratingFallback

  if (!matchRate) return undefined

  const storeConfidence = normalizePercent(
    args.featureStore?.confidence_score ?? 0.55,
  )
  const userConfidence = normalizePercent(
    args.featureUser?.confidence_score ?? 0,
  )
  const confidenceScore = args.featureUser
    ? roundToTwo(
        storeConfidence * 0.55 + userConfidence * 0.45 || storeConfidence,
      )
    : roundToTwo(storeConfidence)

  const preferenceCompleteness = args.featureUser
    ? roundToTwo(
        normalizePercent(args.featureUser.preference_completeness ?? 0),
      )
    : 0

  const grade =
    matchRate >= 90 ? 'S' : matchRate >= 80 ? 'A' : matchRate >= 65 ? 'B' : 'C'

  return {
    matchRate,
    grade,
    confidenceScore,
    preferenceCompleteness,
  } as const
}

export function buildStoreDetailMatchingModel(args: {
  featureUser?: FeatureUser | null
  isLoggedIn: boolean
  locale: AppLocale
  store: Store
}): StoreDetailMatchingModel {
  const featureStore = getFeatureStore(args.store)
  const storeInsights = buildStoreInsights(featureStore, args.locale)
  const normalizedStoreVector = normalizeVector(featureStore?.match_vector)
  const storeVector = Object.keys(normalizedStoreVector).length
    ? normalizedStoreVector
    : vectorFromScores(
        (featureStore?.feature_scores ?? []) as FeatureScoreRow[],
      )
  const normalizedUserVector = args.featureUser
    ? normalizeVector(args.featureUser.match_vector)
    : {}
  const userVector =
    Object.keys(normalizedUserVector).length > 0
      ? normalizedUserVector
      : args.featureUser
        ? vectorFromScores(
            (args.featureUser.feature_scores ?? []) as FeatureScoreRow[],
          )
        : {}

  const userConfidenceMap = buildConfidenceMap(
    (args.featureUser?.feature_scores ?? []) as FeatureScoreRow[],
  )
  const storeConfidenceMap = buildConfidenceMap(
    (featureStore?.feature_scores ?? []) as FeatureScoreRow[],
  )

  const vectorMatchRate = calculateMatchRate({ storeVector, userVector })
  const matchSummary = buildMatchSummary({
    featureStore,
    featureUser: args.featureUser ?? null,
    matchRate: vectorMatchRate,
  })

  const categoryScores = args.isLoggedIn
    ? buildCategoryScores({
        storeVector,
        userScores: (args.featureUser?.feature_scores ??
          []) as FeatureScoreRow[],
      })
    : []

  const radarData = args.isLoggedIn
    ? buildRadarData({ storeVector, userVector })
    : []

  const matchedFeatures = args.isLoggedIn
    ? buildMatchedFeatures({
        storeVector,
        userVector,
        storeConfidence: storeConfidenceMap,
        userConfidence: userConfidenceMap,
        locale: args.locale,
      })
    : []

  const mismatchFeatures = args.isLoggedIn
    ? buildMismatchFeatures({
        storeVector,
        userVector,
        userConfidence: userConfidenceMap,
      })
    : (featureStore?.weak_features ?? []).map((feature, idx) => {
        const title = toLocalizedText(
          feature.reason || feature.value,
          feature.value,
        )
        return {
          id: feature.id || `weak:${feature.type}:${feature.value}:${idx}`,
          key: `${feature.type}:${feature.value}`,
          title,
          description: title,
          score: 35,
          confidenceScore: 0.35,
        }
      })

  const recommendationReasons = storeInsights
    .slice(0, 3)
    .map((insight) => pickText(args.locale, insight.description))
    .filter(Boolean)

  const personalReasons = buildPersonalReasons(
    args.locale,
    matchedFeatures,
    storeInsights,
  )

  return {
    storeStrongFeatures: storeInsights.slice(0, 6),
    recommendationReasons,
    forWho: buildAudienceInsights(storeInsights, args.locale),
    audienceGenderRatio: null,
    matchSummary,
    personalReasons,
    categoryScores,
    radarData,
    matchedFeatures,
    mismatchFeatures: mismatchFeatures as FeatureInsight[],
    loginCta: {
      title: {
        ko: '로그인하고 개인 매칭을 확인해보세요',
        ja: 'ログインして個人マッチングを確認',
        en: 'Log in to see your personal match',
      },
      description: {
        ko: '내 취향 데이터를 연결하면 이 매장과의 궁합을 더 정확하게 보여드려요.',
        ja: '好みデータをつなぐと、この店との相性をより正確に表示します。',
        en: 'Connect your preference data to see a more precise match.',
      },
      buttonLabel: {
        ko: '로그인하기',
        ja: 'ログイン',
        en: 'Log in',
      },
    },
  }
}

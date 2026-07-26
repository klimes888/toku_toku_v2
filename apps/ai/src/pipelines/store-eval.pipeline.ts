import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import { STORE_EVAL_CONFIG } from '../config/eval-config'
import ENV from '../config/env'
import {
  StoreEvalParseError,
  StoreEvalService,
} from '../services/store-eval.service'
import type { StoreAiInput } from '../types/store-ai.types'
import type { StoreEvalOutput, StoreEvalRunOptions, StoreEvalSummary } from '../types/store-eval.types'
import {
  buildNonIzakayaStoreDirNameSet,
  filterNonIzakayaStoreSkipReport,
  loadLatestNonIzakayaStoreSkipReport,
} from '../utils/store-eligibility'
import {
  resolveBundleSnapshotRoot,
  resolveBundledOutputDatasetRoot,
} from '../utils/bundle-paths'
import { buildMatchVectorFromStoreEvalOutput } from './store-eval-match-vector'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const SNAPSHOT_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/snapshot')
const OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/store_eval')

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text : null
}

function formatTimestamp(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '_',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('')
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function resolveLatestRunRoot(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) return null
    return path.join(rootDir, datedDirs[datedDirs.length - 1] as string)
  } catch {
    return null
  }
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

function compactText(value: unknown) {
  return normalizeText(value)
}

function pruneForAi<T>(value: T): T | undefined {
  if (value == null) return undefined
  if (typeof value === 'string') {
    const text = value.trim()
    return (text.length > 0 ? text : undefined) as T | undefined
  }
  if (typeof value === 'number') {
    return (value === 0 ? undefined : value) as T | undefined
  }
  if (typeof value === 'boolean') {
    return (value ? value : undefined) as T | undefined
  }
  if (Array.isArray(value)) {
    const next = value
      .map((item) => pruneForAi(item))
      .filter((item) => item != null)
    return (next.length > 0 ? next : undefined) as T | undefined
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, entry]) => [key, pruneForAi(entry)] as const)
      .filter(([, entry]) => entry != null)
    return (entries.length > 0 ? Object.fromEntries(entries) : undefined) as
      | T
      | undefined
  }

  return undefined
}

function selectMenusByType(
  menus: Array<Record<string, unknown>>,
  type: 'drink' | 'food' | 'party',
  limit: number,
) {
  return menus
    .filter((menu) => normalizeText(menu.type) === type)
    .slice(0, limit)
}

function compactMenuRows(menus: Array<Record<string, unknown>>) {
  return menus
    .map((menu) => {
      const title = compactText(menu.title_ja)
      const description = compactText(menu.description_ja)
      const priceText = compactText(menu.price_text)
      const signature = menu.is_signature === true ? 1 : undefined

      return pruneForAi([title, description, priceText, signature])
    })
    .filter(Array.isArray)
}

function compactReviewRows(
  reviews: Array<Record<string, unknown>>,
  type: 'google' | 'tabelog',
) {
  return reviews
    .map((review) => {
      if (type === 'google') {
        return pruneForAi([
          compactText(review.author_meta),
          compactText(review.rating_aria_label),
          compactText(review.review_date),
          compactText(review.review_text),
        ])
      }

      return pruneForAi([
        review.rating,
        compactText(review.title),
        compactText(review.comment),
        compactText(review.meal_type),
        compactText(review.price_range),
      ])
    })
    .filter(Array.isArray)
}

function compactPeakHourRows(peakHours: Array<Record<string, unknown>>) {
  return peakHours
    .map((entry) =>
      pruneForAi([
        compactText(entry.day),
        typeof entry.hour === 'number' ? entry.hour : undefined,
        typeof entry.percent === 'number' ? entry.percent : undefined,
      ]),
    )
    .filter(Array.isArray)
}

function countNonEmptyText(values: Array<unknown>, minChars: number) {
  return values.reduce<number>((count, value) => {
    const text = compactText(value)
    return text && text.length >= minChars ? count + 1 : count
  }, 0)
}

function totalTextLength(values: Array<unknown>) {
  return values.reduce<number>((total, value) => {
    const text = compactText(value)
    return total + (text?.length ?? 0)
  }, 0)
}

function computeSnapshotQuality(snapshot: Record<string, unknown>) {
  const googleReviews = Array.isArray(snapshot.google_reviews)
    ? (snapshot.google_reviews as Array<Record<string, unknown>>)
    : []
  const tabelogReviews = Array.isArray(snapshot.tabelog_reviews)
    ? (snapshot.tabelog_reviews as Array<Record<string, unknown>>)
    : []
  const representativeMenus = Array.isArray(snapshot.representative_menus)
    ? (snapshot.representative_menus as Array<Record<string, unknown>>)
    : []
  const ratings = Array.isArray(snapshot.ratings)
    ? (snapshot.ratings as Array<Record<string, unknown>>)
    : []
  const seatTypes = Array.isArray(
    (snapshot.seats as Record<string, unknown> | undefined)?.types,
  )
    ? (((snapshot.seats as Record<string, unknown>).types as unknown[]) ?? [])
    : []
  const genres = Array.isArray(
    (snapshot.store_profile as Record<string, unknown> | undefined)?.genres,
  )
    ? (((snapshot.store_profile as Record<string, unknown>).genres as unknown[]) ?? [])
    : []
  const summaryJa = compactText(
    (snapshot.store_profile as Record<string, unknown> | undefined)?.summary_ja,
  )
  const descriptJa = compactText(
    (snapshot.store_profile as Record<string, unknown> | undefined)?.descript_ja,
  )
  const googleTexts = googleReviews.map((review) => review.review_text)
  const tabelogTexts = tabelogReviews.map(
    (review) => review.comment ?? review.title,
  )
  const reviewTextMinChars = STORE_EVAL_CONFIG.quality.review_text_min_chars
  const validGoogleReviewCount = countNonEmptyText(googleTexts, reviewTextMinChars)
  const validTabelogReviewCount = countNonEmptyText(
    tabelogTexts,
    reviewTextMinChars,
  )
  const googleReviewChars = totalTextLength(googleTexts)
  const tabelogReviewChars = totalTextLength(tabelogTexts)
  const totalValidReviewCount = validGoogleReviewCount + validTabelogReviewCount
  const totalReviewChars = googleReviewChars + tabelogReviewChars

  let nonReviewSignals = 0
  if (representativeMenus.length > 0) nonReviewSignals += 1
  if (ratings.length > 0) nonReviewSignals += 1
  if (seatTypes.length > 0) nonReviewSignals += 1
  if (genres.length > 0) nonReviewSignals += 1
  if (summaryJa || descriptJa) nonReviewSignals += 1

  const mode =
    totalValidReviewCount < STORE_EVAL_CONFIG.quality.hard_skip_min_total_valid_reviews &&
    totalReviewChars < STORE_EVAL_CONFIG.quality.hard_skip_min_total_review_chars &&
    nonReviewSignals < STORE_EVAL_CONFIG.quality.hard_skip_min_non_review_signals
      ? 'skipped'
      : totalValidReviewCount >=
            STORE_EVAL_CONFIG.quality.full_eval_min_total_valid_reviews ||
          totalReviewChars >= STORE_EVAL_CONFIG.quality.full_eval_min_total_review_chars
        ? 'full'
        : 'partial'

  const allowDemographics =
    totalValidReviewCount >=
      STORE_EVAL_CONFIG.quality.demographics_min_total_valid_reviews ||
    totalReviewChars >= STORE_EVAL_CONFIG.quality.demographics_min_total_review_chars

  const allowNationality =
    validGoogleReviewCount >=
      STORE_EVAL_CONFIG.quality.nationality_min_google_valid_reviews ||
    googleReviewChars >=
      STORE_EVAL_CONFIG.quality.nationality_min_google_review_chars

  return {
    allowDemographics,
    allowNationality,
    googleReviewChars,
    mode,
    nonReviewSignals,
    tabelogReviewChars,
    totalReviewChars,
    totalValidReviewCount,
    validGoogleReviewCount,
    validTabelogReviewCount,
  }
}

function capScalarConfidence<T extends { confidence_score: number }>(
  value: T,
  cap: number,
) {
  return {
    ...value,
    confidence_score: Math.min(value.confidence_score, cap),
  }
}

function applyPartialGuards(
  output: StoreEvalOutput,
  quality: ReturnType<typeof computeSnapshotQuality>,
) {
  const next: StoreEvalOutput = { ...output }

  if (quality.mode === 'partial') {
    next.overall_confidence_score = Math.min(
      next.overall_confidence_score,
      STORE_EVAL_CONFIG.quality.partial_overall_confidence_cap,
    )

    if (!quality.allowDemographics) {
      next.age_group_popularity = []
      next.gender_group_popularity = []
    }

    if (!quality.allowNationality) {
      next.nationality_popularity = []
    }

    if (!quality.allowDemographics) {
      next.core_scores.small_talk = capScalarConfidence(
        next.core_scores.small_talk,
        STORE_EVAL_CONFIG.quality.conversational_confidence_cap,
      )
      next.core_scores.opposite_sex_talk = capScalarConfidence(
        next.core_scores.opposite_sex_talk,
        STORE_EVAL_CONFIG.quality.conversational_confidence_cap,
      )
    }
  }

  if (!quality.allowDemographics) {
    next.age_group_popularity = []
    next.gender_group_popularity = []
  } else {
    next.age_group_popularity = next.age_group_popularity.map((item) =>
      capScalarConfidence(
        item,
        STORE_EVAL_CONFIG.quality.demographic_confidence_cap,
      ),
    )
    next.gender_group_popularity = next.gender_group_popularity.map((item) =>
      capScalarConfidence(
        item,
        STORE_EVAL_CONFIG.quality.demographic_confidence_cap,
      ),
    )
  }

  if (!quality.allowNationality) {
    next.nationality_popularity = []
  }

  return next
}

function buildCoreEvalInput(
  snapshot: Record<string, unknown>,
  limits: typeof STORE_EVAL_CONFIG.limits,
) {
  const representativeMenus = Array.isArray(snapshot.representative_menus)
    ? (snapshot.representative_menus as Array<Record<string, unknown>>)
    : []
  const googleReviews = Array.isArray(snapshot.google_reviews)
    ? (snapshot.google_reviews as Array<Record<string, unknown>>)
    : []
  const tabelogReviews = Array.isArray(snapshot.tabelog_reviews)
    ? (snapshot.tabelog_reviews as Array<Record<string, unknown>>)
    : []
  const menuGroups = Array.isArray(snapshot.menu_groups)
    ? (snapshot.menu_groups as Array<Record<string, unknown>>)
    : []
  const ratings = Array.isArray(snapshot.ratings)
    ? (snapshot.ratings as Array<Record<string, unknown>>)
    : []
  const peakHours = Array.isArray((snapshot.popular_times as Record<string, unknown> | undefined)?.peak_hours)
    ? (((snapshot.popular_times as Record<string, unknown>).peak_hours as Array<Record<string, unknown>>))
    : []

  return pruneForAi({
    store_ref: snapshot.store_ref ?? {},
    s: {
      avg_price:
        typeof (snapshot.store_profile as Record<string, unknown> | undefined)
          ?.avg_price === 'number'
          ? (snapshot.store_profile as Record<string, unknown>).avg_price
          : undefined,
      genres: Array.isArray(
        (snapshot.store_profile as Record<string, unknown> | undefined)?.genres,
      )
        ? (snapshot.store_profile as Record<string, unknown>).genres
        : undefined,
      name_ja: compactText(
        (snapshot.store_profile as Record<string, unknown> | undefined)?.name_ja,
      ),
      price_avg: compactText(
        (snapshot.store_profile as Record<string, unknown> | undefined)
          ?.price_avg,
      ),
      summary_ja: compactText(
        (snapshot.store_profile as Record<string, unknown> | undefined)
          ?.summary_ja,
      ),
      total_rating:
        typeof (snapshot.store_profile as Record<string, unknown> | undefined)
          ?.total_rating === 'number'
          ? (snapshot.store_profile as Record<string, unknown>).total_rating
          : undefined,
    },
    r: ratings
      .slice(0, limits.ratings_limit)
      .map((item) =>
        pruneForAi([compactText(item.type), item.score, item.vote_count]),
      )
      .filter((row): row is unknown[] => Array.isArray(row)),
    st: pruneForAi({
      counts:
        (snapshot.seats as Record<string, unknown> | undefined)?.counts ??
        undefined,
      types:
        (snapshot.seats as Record<string, unknown> | undefined)?.types ??
        undefined,
    }),
    g: menuGroups
      .slice(0, limits.menu_groups_limit)
      .map((group) =>
        pruneForAi([
          compactText(group.name_ja),
          compactText(group.description_ja),
        ]),
      )
      .filter(Array.isArray),
    md: compactMenuRows(
      selectMenusByType(
        representativeMenus,
        'drink',
        limits.drink_menus_limit,
      ),
    ),
    mf: compactMenuRows(
      selectMenusByType(representativeMenus, 'food', limits.food_menus_limit),
    ),
    mp: compactMenuRows(
      selectMenusByType(representativeMenus, 'party', limits.party_menus_limit),
    ),
    rt: compactReviewRows(
      tabelogReviews.slice(0, limits.tabelog_reviews_limit),
      'tabelog',
    ),
    rg: compactReviewRows(
      googleReviews.slice(0, limits.google_reviews_limit),
      'google',
    ),
    pt: compactPeakHourRows(
      peakHours.slice(0, limits.popular_time_peak_hours_limit),
    ),
  }) as Record<string, unknown>
}

function buildNationalityEvalInput(
  snapshot: Record<string, unknown>,
  limits: typeof STORE_EVAL_CONFIG.limits,
) {
  const representativeMenus = Array.isArray(snapshot.representative_menus)
    ? (snapshot.representative_menus as Array<Record<string, unknown>>)
    : []
  const googleReviews = Array.isArray(snapshot.google_reviews)
    ? (snapshot.google_reviews as Array<Record<string, unknown>>)
    : []

  return pruneForAi({
    store_ref: snapshot.store_ref ?? {},
    s: {
      genres: Array.isArray(
        (snapshot.store_profile as Record<string, unknown> | undefined)?.genres,
      )
        ? (snapshot.store_profile as Record<string, unknown>).genres
        : undefined,
      price_avg: compactText(
        (snapshot.store_profile as Record<string, unknown> | undefined)
          ?.price_avg,
      ),
      summary_ja: compactText(
        (snapshot.store_profile as Record<string, unknown> | undefined)
          ?.summary_ja,
      ),
    },
    md: compactMenuRows(
      selectMenusByType(
        representativeMenus,
        'drink',
        Math.min(limits.drink_menus_limit, 6),
      ),
    ),
    rg: compactReviewRows(
      googleReviews.slice(0, limits.nationality_google_reviews_limit),
      'google',
    ),
    total_google_review_count: googleReviews.length,
  }) as Record<string, unknown>
}

function buildStoreAiInput(snapshot: Record<string, unknown>, storeDirName: string): StoreAiInput {
  const text = (value: unknown) => compactText(value) ?? ''
  const storeProfile = (snapshot.store_profile && typeof snapshot.store_profile === 'object')
    ? (snapshot.store_profile as Record<string, unknown>)
    : {}
  const ratings = Array.isArray(snapshot.ratings)
    ? (snapshot.ratings as Array<Record<string, unknown>>)
    : []
  const tabelogReviews = Array.isArray(snapshot.tabelog_reviews)
    ? (snapshot.tabelog_reviews as Array<Record<string, unknown>>)
    : []
  const googleReviews = Array.isArray(snapshot.google_reviews)
    ? (snapshot.google_reviews as Array<Record<string, unknown>>)
    : []
  const representativeMenus = Array.isArray(snapshot.representative_menus)
    ? (snapshot.representative_menus as Array<Record<string, unknown>>)
    : []

  return {
    ratings: ratings
      .slice(0, 10)
      .map((item) => ({
        score: typeof item.score === 'number' ? item.score : 0,
        type: text(item.type),
        vote_count: typeof item.vote_count === 'number' ? item.vote_count : null,
      }))
      .filter((row) => row.type.length > 0),
    representative_menus: representativeMenus
      .slice(0, 16)
      .map((menu) => ({
        description_ja: text(menu.description_ja),
        price_text: text(menu.price_text),
        title_ja: text(menu.title_ja),
        type: (menu.type === 'food' || menu.type === 'drink' || menu.type === 'party'
          ? menu.type
          : 'food') as 'food' | 'drink' | 'party',
      }))
      .filter((menu) => menu.title_ja.length > 0),
    reviews: {
      google: googleReviews.slice(0, 12).map((review) => ({
        rating_aria_label: text(review.rating_aria_label),
        review_date: text(review.review_date),
        review_text: text(review.review_text),
      })),
      tabelog: tabelogReviews.slice(0, 12).map((review) => ({
        comment: text(review.comment),
        meal_type: text(review.meal_type),
        price_range: text(review.price_range),
        rating: typeof review.rating === 'number' ? review.rating : null,
        title: text(review.title),
        visit_date: text(review.visit_date),
      })),
      totals: {
        google_review_total_count: googleReviews.length > 0 ? googleReviews.length : null,
        tabelog_review_total_count: tabelogReviews.length > 0 ? tabelogReviews.length : null,
      },
    },
    store_profile: {
      avg_price: typeof storeProfile.avg_price === 'number' ? storeProfile.avg_price : null,
      descript_ja: text(storeProfile.descript_ja),
      genres: Array.isArray(storeProfile.genres)
        ? (storeProfile.genres as unknown[])
            .map((g) => text(g))
            .filter((g): g is string => g.length > 0)
        : [],
      name_ja: text(storeProfile.name_ja),
      price_avg: text(storeProfile.price_avg),
      sub_descript_ja: text(storeProfile.sub_descript_ja),
      summary_ja: text(storeProfile.summary_ja),
      total_rating: typeof storeProfile.total_rating === 'number' ? storeProfile.total_rating : null,
    },
    store_ref: {
      store_dir_name: storeDirName,
      tabelog_store_id: text((snapshot.store_ref as any)?.tabelog_store_id) || null,
    },
  }
}

function deriveFeatureTags(output: StoreEvalOutput, limit: number) {
  const items = [
    {
      confidence_score: output.core_scores.quiet_drinking.confidence_score,
      evidence: output.core_scores.quiet_drinking.evidence,
      negative_score: Math.max(0, 10 - output.core_scores.quiet_drinking.score),
      reason: output.core_scores.quiet_drinking.reason,
      score: output.core_scores.quiet_drinking.score,
      source: 'ai' as const,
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
      source: 'ai' as const,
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
      source: 'ai' as const,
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
      source: 'ai' as const,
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
      source: 'ai' as const,
      type: 'budget',
      value: 'reasonable_price',
      weight: 1,
    },
    ...output.age_group_popularity,
    ...output.nationality_popularity,
    ...output.gender_group_popularity,
    ...output.filter_tags,
  ]

  return {
    generated_at: output.generated_at,
    model_name: output.model_name,
    store_ref: output.store_ref,
    tags: items.slice(0, limit),
  }
}

export async function runStoreEvalPipeline(
  options: StoreEvalRunOptions = {},
): Promise<StoreEvalSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const model = provider === 'openai' ? ENV.STORE_EVAL_MODEL : ENV.TRANSLATE_MODEL
  const bundledSnapshotRoot = await resolveBundleSnapshotRoot(
    REPO_ROOT,
    options.bundleKey,
  )
  const snapshotRoot =
    bundledSnapshotRoot ?? (await resolveLatestRunRoot(SNAPSHOT_ROOT))
  if (!snapshotRoot) {
    throw new Error(`Missing snapshot run under ${SNAPSHOT_ROOT}`)
  }

  const limits = STORE_EVAL_CONFIG.limits
  const runId = formatTimestamp(new Date())
  const outputDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'store_eval',
    options.bundleKey,
  )
  const outputRoot = path.join(outputDatasetRoot, runId)
  const entries = await readdir(snapshotRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  const start = options.start ?? 0
  const end = options.end == null ? allStoreDirNames.length : Math.min(options.end, allStoreDirNames.length)
  const selectedStoreDirNames = (options.storeDirNames?.length
    ? allStoreDirNames.filter((name) => options.storeDirNames?.includes(name))
    : allStoreDirNames).slice(start - 1, end)
  const storeContentsDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'store_contents',
    options.bundleKey,
  )
  const nonIzakayaReport = await loadLatestNonIzakayaStoreSkipReport({
    rootDir: storeContentsDatasetRoot,
  })
  const filteredNonIzakayaReport = filterNonIzakayaStoreSkipReport(
    nonIzakayaReport,
    selectedStoreDirNames,
  )
  const skippedStoreDirNameSet = buildNonIzakayaStoreDirNameSet(
    filteredNonIzakayaReport,
  )
  const eligibleStoreDirNames = selectedStoreDirNames.filter(
    (storeDirName) => !skippedStoreDirNameSet.has(storeDirName),
  )
  const reportPath = path.join(outputRoot, 'non_izakaya_report.json')

  const client = createLLMClient(provider)
  const service = new StoreEvalService(
    client,
    model,
    {
      evidenceEnabled: STORE_EVAL_CONFIG.evidence_enabled,
      evaluationTargets: STORE_EVAL_CONFIG.evaluation_targets,
      parseRetryAttempts: STORE_EVAL_CONFIG.parse_retry_attempts,
      reasonMaxChars: STORE_EVAL_CONFIG.reason_max_chars,
      summaryMaxChars: STORE_EVAL_CONFIG.summary_max_chars,
    },
  )
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  let failed = 0
  let processed = 0
  let skipped = 0

  await writeJson(reportPath, {
    eligible_store_count: eligibleStoreDirNames.length,
    eligibility_source_root: filteredNonIzakayaReport.sourceRoot,
    generated_at: new Date().toISOString(),
    selected_store_count: selectedStoreDirNames.length,
    skipped_store_count: filteredNonIzakayaReport.skippedStores.length,
    skipped_stores: filteredNonIzakayaReport.skippedStores,
  })

  console.log('[eval-stores] non-izakaya filter applied', {
    eligibleStores: eligibleStoreDirNames.length,
    eligibilitySourceRoot: filteredNonIzakayaReport.sourceRoot,
    selectedStoresBeforeFilter: selectedStoreDirNames.length,
    skippedNonIzakaya: filteredNonIzakayaReport.skippedStores.length,
  })
  console.log('[eval-stores] non-izakaya report written', {
    reportPath,
    skippedNonIzakaya: filteredNonIzakayaReport.skippedStores.length,
  })

  for (let index = 0; index < eligibleStoreDirNames.length; index += batchSize) {
    const batch = eligibleStoreDirNames.slice(index, index + batchSize)
    await Promise.all(
      batch.map(async (storeDirName) => {
        try {
          const snapshot = await readJsonFile<Record<string, unknown>>(
            path.join(snapshotRoot, storeDirName, 'feature_input.json'),
            {},
          )
          const quality = computeSnapshotQuality(snapshot)
          const coreEvalInput = buildCoreEvalInput(snapshot, limits)
          const nationalityEvalInput = buildNationalityEvalInput(
            snapshot,
            limits,
          )

          if (options.dryRun) {
            skipped += 1
            await Promise.all([
              writeJson(
                path.join(outputRoot, storeDirName, 'feature_eval.core.input.json'),
                coreEvalInput,
              ),
              writeJson(
                path.join(
                  outputRoot,
                  storeDirName,
                  'feature_eval.nationality.input.json',
                ),
                nationalityEvalInput,
              ),
            ])
            return
          }

          if (quality.mode === 'skipped') {
            skipped += 1
            await writeJson(path.join(outputRoot, storeDirName, 'feature_eval.meta.json'), {
              evaluation_mode: quality.mode,
              generated_at: new Date().toISOString(),
              input_snapshot_root: snapshotRoot,
              model_name: model,
              quality,
              summary_max_chars: STORE_EVAL_CONFIG.summary_max_chars,
              skip_reason:
                'Insufficient review text and weak non-review signals for meaningful evaluation.',
              store_dir_name: storeDirName,
            })
            console.log('[eval-stores] store skipped', {
              mode: quality.mode,
              store: storeDirName,
              totalReviewChars: quality.totalReviewChars,
              totalValidReviewCount: quality.totalValidReviewCount,
            })
            return
          }

          const coreResult = await service.evaluateCore(coreEvalInput)
          const nationalityResult = quality.allowNationality
            ? await service.evaluateNationality(nationalityEvalInput)
            : {
                nationality_popularity: [],
                raw: null,
                raw_text: '',
              }

          let output: StoreEvalOutput = {
            age_group_popularity: coreResult.age_group_popularity,
            core_scores: coreResult.core_scores,
            filter_tags: coreResult.filter_tags,
            gender_group_popularity: coreResult.gender_group_popularity,
            generated_at: new Date().toISOString(),
            input_snapshot: {
              core: coreEvalInput,
              nationality: nationalityEvalInput,
            },
            model_name: model,
            nationality_popularity: nationalityResult.nationality_popularity,
            overall_confidence_score: coreResult.overall_confidence_score,
            raw_ai_response: {
              core: coreResult.raw,
              nationality: nationalityResult.raw,
            },
            review_stats: {
              analyzed_google_review_count: Array.isArray(
                (coreEvalInput.rg as unknown[]) ?? [],
              )
                ? (((coreEvalInput.rg as unknown[]) ?? []).length)
                : 0,
              analyzed_tabelog_review_count: Array.isArray(
                (coreEvalInput.rt as unknown[]) ?? [],
              )
                ? (((coreEvalInput.rt as unknown[]) ?? []).length)
                : 0,
              total_google_review_count:
                typeof nationalityEvalInput.total_google_review_count === 'number'
                  ? nationalityEvalInput.total_google_review_count
                  : 0,
              total_tabelog_review_count: Array.isArray(
                (snapshot.tabelog_reviews as unknown[]) ?? [],
              )
                ? ((snapshot.tabelog_reviews as unknown[]).length)
                : 0,
            },
            store_ref:
              (coreEvalInput.store_ref as StoreEvalOutput['store_ref']) ?? {
                store_dir_name: storeDirName,
                tabelog_store_id: null,
              },
            summary: coreResult.summary,
          }
          output = applyPartialGuards(output, quality)
          output.match_vector = buildMatchVectorFromStoreEvalOutput(output)

          const featureTagsOutput = deriveFeatureTags(
            output,
            limits.total_filter_tags_limit,
          )

          await Promise.all([
            writeJson(path.join(outputRoot, storeDirName, 'feature_store.ai.json'), output),
            writeJson(path.join(outputRoot, storeDirName, 'feature_tags.ai.json'), featureTagsOutput),
            writeJson(
              path.join(outputRoot, storeDirName, 'feature_eval.core.raw.json'),
              { raw_text: coreResult.raw_text },
            ),
            writeJson(
              path.join(
                outputRoot,
                storeDirName,
                'feature_eval.nationality.raw.json',
              ),
              { raw_text: nationalityResult.raw_text },
            ),
            writeJson(path.join(outputRoot, storeDirName, 'feature_eval.meta.json'), {
              evaluation_mode: quality.mode,
              generated_at: output.generated_at,
              input_snapshot_root: snapshotRoot,
              model_name: model,
              evidence_enabled: STORE_EVAL_CONFIG.evidence_enabled,
              parse_retry_attempts: STORE_EVAL_CONFIG.parse_retry_attempts,
              quality,
              reason_max_chars: STORE_EVAL_CONFIG.reason_max_chars,
              summary_max_chars: STORE_EVAL_CONFIG.summary_max_chars,
              store_dir_name: storeDirName,
            }),
          ])

          processed += 1
          console.log('[eval-stores] store completed', {
            mode: quality.mode,
            store: storeDirName,
            tags: featureTagsOutput.tags.length,
          })
        } catch (error) {
          failed += 1

          if (error instanceof StoreEvalParseError) {
            await Promise.all(
              error.rawResponses.map((rawText, index) =>
                writeJson(
                  path.join(
                    outputRoot,
                    storeDirName,
                    `feature_eval.${error.passName}.raw.attempt_${index + 1}.json`,
                  ),
                  { raw_text: rawText },
                ),
              ),
            )
          }

          console.error('[eval-stores] store failed', {
            error: error instanceof Error ? error.message : String(error),
            pass:
              error instanceof StoreEvalParseError ? error.passName : undefined,
            store: storeDirName,
          })
        }
      }),
    )
  }

  return {
    dryRun: options.dryRun === true,
    failed,
    outputRoot,
    processed,
    skipped: skipped + filteredNonIzakayaReport.skippedStores.length,
    stores: eligibleStoreDirNames.length,
  }
}

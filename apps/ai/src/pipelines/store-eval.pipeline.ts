import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import ENV from '../config/env'
import { StoreEvalService } from '../services/store-eval.service'
import type { StoreEvalOutput, StoreEvalRunOptions, StoreEvalSummary } from '../types/store-eval.types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const SNAPSHOT_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/snapshot')
const CONFIG_PATH = path.join(REPO_ROOT, 'apps/ai/inputs/store_eval_config.json')
const OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/store_eval')

type EvalConfig = {
  eval?: {
    drink_menus_limit?: number
    food_menus_limit?: number
    google_reviews_limit?: number
    menu_groups_limit?: number
    nationality_google_reviews_limit?: number
    party_menus_limit?: number
    popular_time_peak_hours_limit?: number
    ratings_limit?: number
    tabelog_reviews_limit?: number
    total_filter_tags_limit?: number
  }
}

const DEFAULT_EVAL_LIMITS = {
  drink_menus_limit: 12,
  food_menus_limit: 8,
  google_reviews_limit: 12,
  menu_groups_limit: 12,
  nationality_google_reviews_limit: 30,
  party_menus_limit: 4,
  popular_time_peak_hours_limit: 8,
  ratings_limit: 10,
  tabelog_reviews_limit: 10,
  total_filter_tags_limit: 16,
}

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

async function loadEvalLimits() {
  const config = await readJsonFile<EvalConfig>(CONFIG_PATH, {})
  return {
    ...DEFAULT_EVAL_LIMITS,
    ...(config.eval ?? {}),
  }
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

function buildEvalInput(
  snapshot: Record<string, unknown>,
  limits: ReturnType<typeof Object.assign> extends infer _ ? typeof DEFAULT_EVAL_LIMITS : typeof DEFAULT_EVAL_LIMITS,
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

  return {
    store_ref: snapshot.store_ref ?? {},
    store_profile: snapshot.store_profile ?? {},
    ratings: ratings.slice(0, limits.ratings_limit),
    seats: snapshot.seats ?? {},
    menu_groups: menuGroups.slice(0, limits.menu_groups_limit),
    drink_menus: selectMenusByType(representativeMenus, 'drink', limits.drink_menus_limit),
    food_menus: selectMenusByType(representativeMenus, 'food', limits.food_menus_limit),
    party_menus: selectMenusByType(representativeMenus, 'party', limits.party_menus_limit),
    tabelog_reviews: tabelogReviews.slice(0, limits.tabelog_reviews_limit),
    google_reviews: googleReviews.slice(0, limits.google_reviews_limit),
    nationality_google_reviews: googleReviews.slice(0, limits.nationality_google_reviews_limit),
    popular_times: {
      peak_hours: peakHours.slice(0, limits.popular_time_peak_hours_limit),
      review_count:
        typeof (snapshot.popular_times as Record<string, unknown> | undefined)?.review_count === 'number'
          ? (snapshot.popular_times as Record<string, unknown>).review_count
          : null,
    },
    total_google_review_count: googleReviews.length,
    total_tabelog_review_count: tabelogReviews.length,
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
  const snapshotRoot = await resolveLatestRunRoot(SNAPSHOT_ROOT)
  if (!snapshotRoot) {
    throw new Error(`Missing snapshot run under ${SNAPSHOT_ROOT}`)
  }

  const limits = await loadEvalLimits()
  const outputRoot = path.join(OUTPUT_ROOT, formatTimestamp(new Date()))
  const entries = await readdir(snapshotRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  const start = options.start ?? 0
  const end = options.end == null ? allStoreDirNames.length : Math.min(options.end, allStoreDirNames.length)
  const selectedStoreDirNames = (options.storeDirNames?.length
    ? allStoreDirNames.filter((name) => options.storeDirNames?.includes(name))
    : allStoreDirNames).slice(start, end)

  const service = new StoreEvalService(createLLMClient(provider), model)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  let failed = 0
  let processed = 0
  let skipped = 0

  for (let index = 0; index < selectedStoreDirNames.length; index += batchSize) {
    const batch = selectedStoreDirNames.slice(index, index + batchSize)
    await Promise.all(
      batch.map(async (storeDirName) => {
        try {
          const snapshot = await readJsonFile<Record<string, unknown>>(
            path.join(snapshotRoot, storeDirName, 'feature_input.json'),
            {},
          )
          const evalInput = buildEvalInput(snapshot, limits)

          if (options.dryRun) {
            skipped += 1
            await writeJson(path.join(outputRoot, storeDirName, 'feature_eval.input.json'), evalInput)
            return
          }

          const output = await service.evaluate(evalInput)
          const featureTagsOutput = deriveFeatureTags(output, limits.total_filter_tags_limit)

          await Promise.all([
            writeJson(path.join(outputRoot, storeDirName, 'feature_store.ai.json'), output),
            writeJson(path.join(outputRoot, storeDirName, 'feature_tags.ai.json'), featureTagsOutput),
            writeJson(path.join(outputRoot, storeDirName, 'feature_eval.meta.json'), {
              generated_at: output.generated_at,
              input_snapshot_root: snapshotRoot,
              model_name: model,
              store_dir_name: storeDirName,
            }),
          ])

          processed += 1
          console.log('[eval-stores] store completed', {
            store: storeDirName,
            tags: featureTagsOutput.tags.length,
          })
        } catch (error) {
          failed += 1
          console.error('[eval-stores] store failed', {
            error: error instanceof Error ? error.message : String(error),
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
    skipped,
    stores: selectedStoreDirNames.length,
  }
}

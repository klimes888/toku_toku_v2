import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type {
  FeatureTagEvalItem,
  ScalarScore,
  StoreEvalOutput,
  StoreEvalRunOptions,
  StoreEvalSummary,
} from '../types/store-eval.types'
import { buildMatchVectorFromStoreEvalOutput } from './store-eval-match-vector'
import { resolveBundledOutputDatasetRoot } from '../utils/bundle-paths'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/store_eval')
const POSTPROCESSED_OUTPUT_ROOT = path.join(
  AI_ROOT,
  'outputs/store_eval_postprocessed',
)

const AGE_GROUP_VALUES = new Set([
  'early_20s',
  'late_20s',
  'early_30s',
  'late_30s',
  '40s',
  '50s_plus',
])

const GENDER_GROUP_VALUES = new Set(['women', 'men', 'mixed'])
const NATIONALITY_VALUES = new Set([
  'japanese',
  'korean',
  'chinese',
  'taiwanese',
  'southeast_asian',
  'westerner',
])

const CORE_SCORE_LABELS: Record<string, string> = {
  drink_quality: 'drink_quality',
  opposite_sex_talk: 'opposite_sex_talk',
  quiet_drinking: 'quiet_drinking',
  small_talk: 'small_talk',
  solo_drinking: 'solo_drinking',
  value_for_money: 'value_for_money',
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

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

async function resolveLatestRunRoot(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) return null

    const latest = datedDirs[datedDirs.length - 1]
    return latest ? path.join(rootDir, latest) : null
  } catch {
    return null
  }
}

function normalizeFeatureTagItem(
  item: FeatureTagEvalItem,
  expectedType?: 'age_group' | 'gender_group' | 'nationality',
): FeatureTagEvalItem {
  const next = { ...item }

  if (expectedType) {
    next.type = expectedType
    return next
  }

  if (AGE_GROUP_VALUES.has(next.value)) {
    next.type = 'age_group'
    return next
  }

  if (GENDER_GROUP_VALUES.has(next.value)) {
    next.type = 'gender_group'
    return next
  }

  if (NATIONALITY_VALUES.has(next.value)) {
    next.type = 'nationality'
    return next
  }

  return next
}

function normalizeFeatureTagItems(
  items: FeatureTagEvalItem[] | undefined,
  expectedType?: 'age_group' | 'gender_group' | 'nationality',
) {
  return (items ?? []).map((item) => normalizeFeatureTagItem(item, expectedType))
}

function clamp(value: number, min: number, max: number) {
  if (Number.isNaN(value)) return min
  return Math.min(Math.max(value, min), max)
}

function roundToOne(value: number) {
  return Math.round(value * 10) / 10
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeScalarReason(score: ScalarScore): ScalarScore {
  return {
    ...score,
    reason: cleanText(score.reason).replace(/\s+/g, ' '),
  }
}

function normalizeTagReasons(items: FeatureTagEvalItem[]) {
  return items.map((item) => ({
    ...item,
    reason: cleanText(item.reason).replace(/\s+/g, ' '),
  }))
}

function collectCoreScores(input: StoreEvalOutput) {
  return Object.entries(input.core_scores).map(([key, value]) => ({
    key,
    label: CORE_SCORE_LABELS[key] ?? key,
    value: normalizeScalarReason(value),
  }))
}

function deriveOverallScore(input: StoreEvalOutput) {
  const scores = Object.values(input.core_scores)
    .map((item) => item.score)
    .filter((value) => typeof value === 'number')

  if (scores.length === 0) return 0
  return roundToOne(scores.reduce((sum, value) => sum + value, 0) / scores.length)
}

function deriveOverallConfidence(input: StoreEvalOutput) {
  const scores = Object.values(input.core_scores)
    .map((item) => item.confidence_score)
    .filter((value) => typeof value === 'number')

  if (scores.length === 0) return 0

  const blended = input.overall_confidence_score
    ? (scores.reduce((sum, value) => sum + value, 0) / scores.length +
        input.overall_confidence_score) /
      2
    : scores.reduce((sum, value) => sum + value, 0) / scores.length

  return roundToOne(clamp(blended, 0, 1))
}

function deriveFeatureLabels(input: StoreEvalOutput) {
  const ranked = collectCoreScores(input).sort((a, b) => b.value.score - a.value.score)
  const strong_features = ranked
    .filter((item) => item.value.score >= 7)
    .slice(0, 3)
    .map((item) => item.label)
  const weak_features = ranked
    .filter((item) => item.value.score <= 4)
    .slice(0, 3)
    .map((item) => item.label)

  return { strong_features, weak_features }
}

function postProcessStoreEvalOutput(
  input: StoreEvalOutput,
): { corrected: StoreEvalOutput; corrections: string[] } {
  const corrections: string[] = []

  const age_group_popularity = normalizeFeatureTagItems(
    input.age_group_popularity,
    'age_group',
  )
  const gender_group_popularity = normalizeFeatureTagItems(
    input.gender_group_popularity,
    'gender_group',
  )
  const nationality_popularity = normalizeFeatureTagItems(
    input.nationality_popularity,
    'nationality',
  )
  const filter_tags = normalizeTagReasons(normalizeFeatureTagItems(input.filter_tags))
  const age_group_popularity_with_reasons = normalizeTagReasons(age_group_popularity)
  const gender_group_popularity_with_reasons = normalizeTagReasons(
    gender_group_popularity,
  )
  const nationality_popularity_with_reasons = normalizeTagReasons(
    nationality_popularity,
  )
  const core_scores = Object.fromEntries(
    Object.entries(input.core_scores).map(([key, value]) => [
      key,
      normalizeScalarReason(value),
    ]),
  ) as StoreEvalOutput['core_scores']

  const overall_score =
    input.overall_score == null ? deriveOverallScore({ ...input, core_scores }) : input.overall_score
  const confidence_score =
    input.confidence_score == null
      ? deriveOverallConfidence({ ...input, core_scores })
      : roundToOne(clamp(input.confidence_score, 0, 1))
  const overall_confidence_score = roundToOne(
    clamp(input.overall_confidence_score ?? confidence_score, 0, 1),
  )
  const { strong_features, weak_features } = deriveFeatureLabels({
    ...input,
    core_scores,
  })
  const match_vector = buildMatchVectorFromStoreEvalOutput({
    ...input,
    age_group_popularity: age_group_popularity_with_reasons,
    core_scores,
    filter_tags,
    gender_group_popularity: gender_group_popularity_with_reasons,
    nationality_popularity: nationality_popularity_with_reasons,
    overall_confidence_score,
    overall_score,
    strong_features,
    weak_features,
  })

  const before = JSON.stringify({
    age_group_popularity: input.age_group_popularity,
    confidence_score: input.confidence_score,
    core_scores: input.core_scores,
    filter_tags: input.filter_tags,
    gender_group_popularity: input.gender_group_popularity,
    match_vector: input.match_vector,
    nationality_popularity: input.nationality_popularity,
    overall_score: input.overall_score,
    strong_features: input.strong_features,
    weak_features: input.weak_features,
  })
  const after = JSON.stringify({
    age_group_popularity: age_group_popularity_with_reasons,
    confidence_score,
    core_scores,
    filter_tags,
    gender_group_popularity: gender_group_popularity_with_reasons,
    match_vector,
    nationality_popularity: nationality_popularity_with_reasons,
    overall_score,
    strong_features,
    weak_features,
  })

  if (before !== after) {
    corrections.push('normalized eval output fields')
  }
  if (input.overall_score == null) {
    corrections.push('filled overall_score')
  }
  if (input.confidence_score == null) {
    corrections.push('filled confidence_score')
  }
  if (input.strong_features == null || input.weak_features == null) {
    corrections.push('filled strong/weak_features')
  }

  return {
    corrected: {
      ...input,
      age_group_popularity: age_group_popularity_with_reasons,
      confidence_score,
      core_scores,
      filter_tags,
      gender_group_popularity: gender_group_popularity_with_reasons,
      match_vector,
      nationality_popularity: nationality_popularity_with_reasons,
      overall_confidence_score,
      overall_score,
      strong_features,
      weak_features,
    },
    corrections,
  }
}

export async function runStoreEvalPostprocessPipeline(
  options: StoreEvalRunOptions = {},
): Promise<StoreEvalSummary & { sourceRoot: string }> {
  const sourceDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'store_eval',
    options.bundleKey,
  )
  const sourceRoot = await resolveLatestRunRoot(sourceDatasetRoot)

  if (!sourceRoot) {
    throw new Error(`Missing store_eval run under ${sourceDatasetRoot}`)
  }

  const outputDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'store_eval_postprocessed',
    options.bundleKey,
  )
  const outputRoot = path.join(
    outputDatasetRoot,
    formatTimestamp(new Date()),
  )
  const entries = await readdir(sourceRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const selectedStoreDirNames = (
    options.storeDirNames?.length
      ? allStoreDirNames.filter((name) => options.storeDirNames?.includes(name))
      : allStoreDirNames
  ).slice(
    options.start ?? 0,
    options.end == null ? allStoreDirNames.length : options.end,
  )

  let failed = 0
  let processed = 0
  let skipped = 0

  for (const storeDirName of selectedStoreDirNames) {
    try {
      const sourceDir = path.join(sourceRoot, storeDirName)
      const targetDir = path.join(outputRoot, storeDirName)
      await mkdir(targetDir, { recursive: true })

      const featureStore = await readJsonFile<StoreEvalOutput | null>(
        path.join(sourceDir, 'feature_store.ai.json'),
        null,
      )
      const featureTags = await readJsonFile<{
        generated_at?: string
        model_name?: string
        store_ref?: Record<string, unknown>
        tags?: FeatureTagEvalItem[]
      } | null>(path.join(sourceDir, 'feature_tags.ai.json'), null)
      const meta = await readJsonFile<Record<string, unknown> | null>(
        path.join(sourceDir, 'feature_eval.meta.json'),
        null,
      )

      if (!featureStore || !featureTags) {
        skipped += 1
        continue
      }

      const { corrected, corrections } = postProcessStoreEvalOutput(featureStore)
      const correctedTags = {
        ...featureTags,
        tags: normalizeFeatureTagItems(featureTags.tags),
      }

      await Promise.all([
        writeJson(path.join(targetDir, 'feature_store.ai.json'), corrected),
        writeJson(path.join(targetDir, 'feature_tags.ai.json'), correctedTags),
        writeJson(path.join(targetDir, 'feature_eval.meta.json'), {
          ...(meta ?? {}),
          post_processed_at: new Date().toISOString(),
          post_processing: {
            corrections,
            source_root: sourceRoot,
          },
        }),
      ])

      for (const filename of [
        'feature_eval.core.raw.json',
        'feature_eval.nationality.raw.json',
        'feature_eval.core.raw.attempt_1.json',
        'feature_eval.core.raw.attempt_2.json',
        'feature_eval.nationality.raw.attempt_1.json',
        'feature_eval.nationality.raw.attempt_2.json',
      ]) {
        const sourceFile = path.join(sourceDir, filename)
        const targetFile = path.join(targetDir, filename)

        try {
          await cp(sourceFile, targetFile)
        } catch {
          // optional artifact
        }
      }

      processed += 1
      console.log('[post-process-eval-stores] store completed', {
        corrections: corrections.length,
        store: storeDirName,
      })
    } catch (error) {
      failed += 1
      console.error('[post-process-eval-stores] store failed', {
        error: error instanceof Error ? error.message : String(error),
        store: storeDirName,
      })
    }
  }

  return {
    dryRun: false,
    failed,
    outputRoot,
    processed,
    skipped,
    sourceRoot,
    stores: selectedStoreDirNames.length,
  }
}

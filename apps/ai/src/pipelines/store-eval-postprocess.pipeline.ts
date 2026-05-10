import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type {
  FeatureTagEvalItem,
  StoreEvalOutput,
  StoreEvalRunOptions,
  StoreEvalSummary,
} from '../types/store-eval.types'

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
  'mid_20s',
  'late_20s',
  'early_30s',
  'mid_30s',
  'late_30s',
  'early_40s',
  'mid_40s',
  'late_40s',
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
  const filter_tags = normalizeFeatureTagItems(input.filter_tags)

  const before = JSON.stringify({
    age_group_popularity: input.age_group_popularity,
    filter_tags: input.filter_tags,
    gender_group_popularity: input.gender_group_popularity,
    nationality_popularity: input.nationality_popularity,
  })
  const after = JSON.stringify({
    age_group_popularity,
    filter_tags,
    gender_group_popularity,
    nationality_popularity,
  })

  if (before !== after) {
    corrections.push('normalized feature tag type fields')
  }

  return {
    corrected: {
      ...input,
      age_group_popularity,
      filter_tags,
      gender_group_popularity,
      nationality_popularity,
    },
    corrections,
  }
}

export async function runStoreEvalPostprocessPipeline(
  options: StoreEvalRunOptions = {},
): Promise<StoreEvalSummary & { sourceRoot: string }> {
  const sourceRoot = await resolveLatestRunRoot(OUTPUT_ROOT)

  if (!sourceRoot) {
    throw new Error(`Missing store_eval run under ${OUTPUT_ROOT}`)
  }

  const outputRoot = path.join(
    POSTPROCESSED_OUTPUT_ROOT,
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

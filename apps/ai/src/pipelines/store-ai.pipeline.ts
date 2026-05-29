import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import ENV from '../config/env'
import { StoreAiService } from '../services/store-ai.service'
import type {
  StoreAiInput,
  StoreAiOutput,
  StoreAiRunOptions,
  StoreAiSummary,
} from '../types/store-ai.types'
import { chunkArray } from '../utils/batch'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const INPUT_DATA_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/input_data')
const OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/store_ai')

function normalizeText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function truncateText(value: unknown, maxChars: number) {
  const text = normalizeText(value)
  if (!text) return ''
  return text.length > maxChars ? `${text.slice(0, Math.max(0, maxChars - 1))}…` : text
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

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

type StoreAiMetaOnlyOutput = {
  meta: StoreAiOutput['meta']
  store_ref: StoreAiOutput['store_ref']
}

function hasStoreAiEvidence(input: StoreAiInput) {
  const profile = input.store_profile
  if (profile.descript_ja.trim() || profile.sub_descript_ja.trim() || profile.summary_ja.trim()) {
    return true
  }

  if (input.representative_menus.some((menu) => menu.title_ja.trim() || menu.description_ja.trim())) {
    return true
  }

  if (input.ratings.some((row) => Number.isFinite(row.score) || typeof row.vote_count === 'number')) {
    return true
  }

  const hasTabelog = input.reviews.tabelog.some((review) => review.title.trim() || review.comment.trim())
  if (hasTabelog) return true

  const hasGoogle = input.reviews.google.some((review) => review.review_text.trim())
  if (hasGoogle) return true

  return false
}

type InputStorePayload = {
  avg_price?: number | null
  descript?: { ja?: string | null } | null
  genres?: string[] | null
  name?: { ja?: string | null } | null
  price_avg?: string | null
  sub_descript?: { ja?: string | null } | null
  summary?: { ja?: string | null } | null
  tabelog_review_count?: number | null
  tabelog_store_id?: string | null
  total_rating?: number | null
}

type InputRatingsPayload = {
  ratings?: Array<{
    ratings?: number | null
    type?: string | null
    vote_count?: number | null
  }>
}

type InputTabelogReviewsPayload = {
  comments?: Array<{
    comment?: string | null
    meal_type?: string | null
    price_range?: string | null
    rating?: number | null
    title?: string | null
    visit_date?: string | null
  }>
}

type InputGoogleExtractPayload = {
  place_review_total_count?: number | null
  reviews?: Array<{
    rating_aria_label?: string | null
    review_date?: string | null
    review_text?: string | null
  }>
}

type InputMenusPayload = {
  menus?: Array<{
    description?: { ja?: string | null } | null
    is_signature?: boolean | null
    price_text?: string | null
    title?: { ja?: string | null } | null
    type?: string | null
  }>
}

function buildInput(args: {
  storeDirName: string
  store: InputStorePayload
  ratings: InputRatingsPayload
  tabelogReviews: InputTabelogReviewsPayload
  googleExtract: InputGoogleExtractPayload | null
  menus: InputMenusPayload
}): StoreAiInput {
  const { storeDirName, store, ratings, tabelogReviews, googleExtract, menus } = args

  const ratingRows = (ratings.ratings ?? [])
    .map((item) => ({
      type: normalizeText(item.type),
      score: typeof item.ratings === 'number' ? item.ratings : NaN,
      vote_count: typeof item.vote_count === 'number' ? item.vote_count : null,
    }))
    .filter((row) => row.type && Number.isFinite(row.score))
    .slice(0, 10)

  const tabelog = (tabelogReviews.comments ?? [])
    .slice(0, 12)
    .map((review) => ({
      rating: typeof review.rating === 'number' ? review.rating : null,
      meal_type: truncateText(review.meal_type, 20),
      visit_date: truncateText(review.visit_date, 40),
      title: truncateText(review.title, 140),
      comment: truncateText(review.comment, 420),
    }))

  const google = (googleExtract?.reviews ?? [])
    .slice(0, 12)
    .map((review) => ({
      rating_aria_label: truncateText(review.rating_aria_label, 80),
      review_date: truncateText(review.review_date, 40),
      review_text: truncateText(review.review_text, 420),
    }))

  const representativeMenus = (menus.menus ?? [])
    .slice()
    .sort((a, b) => (b.is_signature ? 1 : 0) - (a.is_signature ? 1 : 0))
    .slice(0, 16)
    .map((menu) => ({
      title_ja: truncateText(menu.title?.ja, 80),
      description_ja: truncateText(menu.description?.ja, 140),
      price_text: truncateText(menu.price_text, 40),
      type: (menu.type === 'drink' || menu.type === 'party' || menu.type === 'food'
        ? menu.type
        : 'food') as 'food' | 'party' | 'drink',
    }))
    .filter((menu) => menu.title_ja.length > 0)

  return {
    store_ref: {
      store_dir_name: storeDirName,
      tabelog_store_id: store.tabelog_store_id ?? null,
    },
    store_profile: {
      name_ja: truncateText(store.name?.ja, 80),
      genres: Array.isArray(store.genres) ? store.genres.filter(Boolean).slice(0, 8) : [],
      price_avg: truncateText(store.price_avg, 40),
      avg_price: typeof store.avg_price === 'number' ? store.avg_price : null,
      total_rating: typeof store.total_rating === 'number' ? store.total_rating : null,
      descript_ja: truncateText(store.descript?.ja, 220),
      sub_descript_ja: truncateText(store.sub_descript?.ja, 520),
      summary_ja: truncateText(store.summary?.ja, 520),
    },
    ratings: ratingRows,
    reviews: {
      totals: {
        tabelog_review_total_count:
          typeof store.tabelog_review_count === 'number'
            ? store.tabelog_review_count
            : null,
        google_review_total_count:
          typeof googleExtract?.place_review_total_count === 'number'
            ? googleExtract.place_review_total_count
            : null,
      },
      tabelog,
      google,
    },
    representative_menus: representativeMenus,
  }
}

export async function runStoreAiPipeline(
  options: StoreAiRunOptions = {},
): Promise<StoreAiSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const model =
    (ENV as any).STORE_AI_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)

  const inputRoot = await resolveLatestRunRoot(INPUT_DATA_ROOT)
  if (!inputRoot) {
    throw new Error(`Missing input_data run under ${INPUT_DATA_ROOT}`)
  }

  const outputRoot = path.join(OUTPUT_ROOT, formatTimestamp(new Date()))
  const entries = await readdir(inputRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const start = options.start ?? 0
  const end = options.end == null ? allStoreDirNames.length : Math.min(options.end, allStoreDirNames.length)
  const selectedStoreDirNames = (options.storeDirNames?.length
    ? allStoreDirNames.filter((name) => options.storeDirNames?.includes(name))
    : allStoreDirNames).slice(start, end)

  const client = createLLMClient(provider)
  const service = new StoreAiService(client, model)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const batches = chunkArray(selectedStoreDirNames, batchSize)
  let failed = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[store-ai] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, processed, skipped }

    await Promise.all(
      batch.map(async (storeDirName) => {
        console.log('[store-ai] store started', { store: storeDirName })
        try {
          const dir = path.join(inputRoot, storeDirName)
          const [store, ratings, menus, tabelogReviews, googleExtract] = await Promise.all([
            readJsonFile<InputStorePayload>(path.join(dir, 'store.payload.json'), {}),
            readJsonFile<InputRatingsPayload>(path.join(dir, 'ratings.payload.json'), {}),
            readJsonFile<InputMenusPayload>(path.join(dir, 'menus.payload.json'), {}),
            readJsonFile<InputTabelogReviewsPayload>(path.join(dir, 'tabelog_reviews.json'), {}),
            readJsonFile<InputGoogleExtractPayload | null>(path.join(dir, 'google_extract.json'), null),
          ])

          const input = buildInput({
            googleExtract,
            menus,
            ratings,
            store,
            storeDirName,
            tabelogReviews,
          })

          if (options.dryRun) {
            skipped += 1
            await writeJson(path.join(outputRoot, storeDirName, 'store.input.json'), input)
            console.log('[store-ai] store dry-run snapshot written', { store: storeDirName })
            return
          }

          const meta: StoreAiOutput['meta'] = {
            generated_at: new Date().toISOString(),
            model_name: model,
            sources: [
              'store.payload.json',
              'ratings.payload.json',
              'menus.payload.json',
              'tabelog_reviews.json',
              'google_extract.json',
            ],
          }

          const output: StoreAiOutput | StoreAiMetaOnlyOutput = hasStoreAiEvidence(input)
            ? {
                ...(await service.generate(input)),
                meta,
                store_ref: input.store_ref,
              }
            : {
                meta,
                store_ref: input.store_ref,
              }

          await writeJson(path.join(outputRoot, storeDirName, 'store.ai.json'), output)
          processed += 1
          console.log('[store-ai] store completed', { store: storeDirName })
        } catch (error) {
          failed += 1
          console.error('[store-ai] store failed', {
            error: error instanceof Error ? error.message : String(error),
            store: storeDirName,
          })
        }
      }),
    )

    console.log('[store-ai] batch completed', {
      batch: batchIndex + 1,
      failed: failed - before.failed,
      processed: processed - before.processed,
      skipped: skipped - before.skipped,
      totalBatches: batches.length,
    })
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

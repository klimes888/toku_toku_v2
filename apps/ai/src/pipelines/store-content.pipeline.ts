import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLLMClient } from '../clients/create-llm-client'
import { resolveStoreContentRange } from '../config/ai.config'
import ENV from '../config/env'
import {
  StoreContentJsonParseError,
  StoreContentService,
} from '../services/store-content.service'
import { StoreAiService } from '../services/store-ai.service'
import type {
  MenuGroup,
  MenuGroupsPayload,
  MenusPayload,
  PaymentsPayload,
  RatingPayload,
  RepresentativeMenu,
  StoreCategoriesOutput,
  StoreContentInput,
  StoreContentOutput,
  StoreContentRunOptions,
  StoreContentSummary,
  StorePayload,
  StoreRef,
} from '../types/store-content.types'
import { chunkArray } from '../utils/batch'
import type { StoreAiInput } from '../types/store-ai.types'
import {
  resolveBundleInputDataRoot,
  resolveBundledOutputDatasetRoot,
} from '../utils/bundle-paths'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(AI_ROOT, '../..')
const DEFAULT_CATEGORIZATION_ROOT = path.join(AI_ROOT, 'outputs/categorization')
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/store_contents')
const DEFAULT_INPUT_DATA_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/input_data')
const DEFAULT_EXTRACT_ROOT = path.join(REPO_ROOT, 'crawler/outputs/extract')

type StoreContentUnit = {
  googleExtract: Record<string, unknown> | null
  menuGroups: MenuGroupsPayload
  menus: MenusPayload
  payments: PaymentsPayload
  ratings: RatingPayload
  store: StorePayload
  storeCategories: StoreCategoriesOutput | null
  storeDirName: string
  tabelogReviews: Record<string, unknown> | null
}

function buildStoreAiInputFromStoreContentInput(args: {
  input: StoreContentInput
  storeDirName: string
}): StoreAiInput {
  const { input, storeDirName } = args
  return {
    store_ref: {
      store_dir_name: storeDirName,
      tabelog_store_id: input.store_ref.tabelog_store_id ?? null,
    },
    store_profile: {
      name_ja: input.store.name_ja,
      genres: input.store.categories ?? [],
      price_avg: input.store.price_avg,
      avg_price: null,
      total_rating: input.store.total_rating ?? null,
      descript_ja: input.store.descript_ja,
      sub_descript_ja: input.store.sub_descript_ja,
      summary_ja: input.store.summary_ja,
    },
    ratings: (input.ratings ?? []).map((row) => ({
      type: row.type,
      score: row.score,
      vote_count: null,
    })),
    reviews: {
      totals: {
        tabelog_review_total_count: input.reviews.totals.tabelog_review_total_count ?? null,
        google_review_total_count: input.reviews.totals.google_review_total_count ?? null,
      },
      tabelog: (input.reviews.tabelog ?? []).map((review) => ({
        rating: review.rating,
        meal_type: review.meal_type,
        visit_date: review.visit_date,
        title: review.title,
        comment: review.comment,
      })),
      google: (input.reviews.google ?? []).map((review) => ({
        rating_aria_label: review.rating_aria_label,
        review_date: review.review_date,
        review_text: review.review_text,
      })),
    },
    representative_menus: (input.representative_menus ?? []).map((menu) => ({
      title_ja: menu.title_ja,
      description_ja: menu.description_ja,
      price_text: menu.price_text,
      type: menu.type,
    })),
  }
}

function asText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function truncateText(value: unknown, maxChars: number) {
  const text = asText(value)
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

async function resolveLatestRunRoot(rootDir: string): Promise<string> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return rootDir
    }

    const latestDir = datedDirs[datedDirs.length - 1]
    return latestDir ? path.join(rootDir, latestDir) : rootDir
  } catch {
    return rootDir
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

async function loadUnit(args: {
  categorizationRoot: string
  dataizationRoot: string
  extractRoot: string
  inputDataRoot: string | null
  storeDirName: string
}): Promise<StoreContentUnit> {
  const { categorizationRoot, dataizationRoot, extractRoot, inputDataRoot, storeDirName } = args
  const inputDir = inputDataRoot ? path.join(inputDataRoot, storeDirName) : null
  const dataizationDir = inputDir ?? path.join(dataizationRoot, storeDirName)
  const categorizationDir = path.join(categorizationRoot, storeDirName)
  const extractDir = path.join(extractRoot, storeDirName)

  const [store, menuGroups, menus, payments, ratings, storeCategories, googleExtract] = await Promise.all([
    readJsonFile<StorePayload>(path.join(dataizationDir, 'store.payload.json'), { store_ref: {} }),
    readJsonFile<MenuGroupsPayload>(path.join(dataizationDir, 'menu_groups.payload.json'), {
      menu_groups: [],
      store_ref: {},
    }),
    readJsonFile<MenusPayload>(path.join(dataizationDir, 'menus.payload.json'), {
      menus: [],
      store_ref: {},
    }),
    readJsonFile<PaymentsPayload>(path.join(dataizationDir, 'payments.payload.json'), {
      payments: [],
      store_ref: {},
    }),
    readJsonFile<RatingPayload>(path.join(dataizationDir, 'ratings.payload.json'), {
      ratings: [],
      store_ref: {},
    }),
    readJsonFile<StoreCategoriesOutput | null>(
      path.join(categorizationDir, 'store_categories.ai.json'),
      null,
    ),
    readJsonFile<Record<string, unknown> | null>(path.join(dataizationDir, 'google_extract.json'), null),
  ])

  const tabelogReviews =
    (await readJsonFile<Record<string, unknown> | null>(path.join(dataizationDir, 'tabelog_reviews.json'), null)) ??
    (await readJsonFile<Record<string, unknown> | null>(path.join(extractDir, 'reviews.json'), null))

  return {
    googleExtract,
    menuGroups,
    menus,
    payments,
    ratings,
    store,
    storeCategories,
    storeDirName,
    tabelogReviews,
  }
}

function getStoreRef(unit: StoreContentUnit): StoreRef {
  return unit.store.store_ref ?? unit.menus.store_ref ?? unit.payments.store_ref ?? unit.ratings.store_ref ?? {}
}

function pickRepresentativeMenus(menus: MenusPayload['menus'], menuGroups: MenuGroup[]): RepresentativeMenu[] {
  const groupNameByKey = new Map(menuGroups.map((group) => [group.key, asText(group.name?.ja)]))
  const sorted = [...menus].sort((left, right) => {
    const leftSignature = left.is_signature ? 1 : 0
    const rightSignature = right.is_signature ? 1 : 0
    if (leftSignature !== rightSignature) {
      return rightSignature - leftSignature
    }

    const leftPrice = left.price_amount ?? 0
    const rightPrice = right.price_amount ?? 0
    if (leftPrice !== rightPrice) {
      return rightPrice - leftPrice
    }

    return left.order - right.order
  })

  const picked: RepresentativeMenu[] = []
  const seenGroups = new Set<string>()

  for (const menu of sorted) {
    if (picked.length >= 10) break
    const titleJa = asText(menu.title?.ja)
    if (!titleJa) continue
    const groupKey = menu.group_key ?? '__ungrouped__'
    if (seenGroups.has(groupKey) && picked.length >= 6 && !menu.is_signature) {
      continue
    }

    seenGroups.add(groupKey)
    picked.push({
      description_ja: asText(menu.description?.ja),
      group_name_ja: menu.group_key ? groupNameByKey.get(menu.group_key) ?? '' : '',
      is_signature: Boolean(menu.is_signature),
      key: menu.key,
      price_text: asText(menu.price_text),
      title_ja: titleJa,
      type: menu.type,
    })
  }

  return picked
}

function buildStoreContentInput(unit: StoreContentUnit): StoreContentInput {
  const tabelogComments = Array.isArray((unit.tabelogReviews as any)?.comments)
    ? ((unit.tabelogReviews as any).comments as Array<Record<string, unknown>>)
    : []
  const googleReviews = Array.isArray((unit.googleExtract as any)?.reviews)
    ? ((unit.googleExtract as any).reviews as Array<Record<string, unknown>>)
    : []
  const googleReviewTotalCount =
    typeof (unit.googleExtract as any)?.place_review_total_count === 'number'
      ? ((unit.googleExtract as any).place_review_total_count as number)
      : null

  return {
    menu_groups: unit.menuGroups.menu_groups.map((group) => ({
      description_ja: asText(group.description?.ja),
      key: group.key,
      name_ja: asText(group.name?.ja),
    })),
    payments: unit.payments.payments.map((payment) => ({
      label: asText(payment.descript),
      type: payment.type,
      value: payment.value,
    })),
    ratings: unit.ratings.ratings
      .filter((rating) => rating.section === 'average')
      .map((rating) => ({
        score: rating.ratings,
        type: rating.type,
      })),
    reviews: {
      google: googleReviews.slice(0, 12).map((review) => ({
        rating_aria_label: truncateText(review.rating_aria_label, 80),
        review_date: truncateText(review.review_date, 40),
        review_text: truncateText(review.review_text, 420),
      })),
      tabelog: tabelogComments.slice(0, 12).map((review) => ({
        comment: truncateText(review.comment, 420),
        meal_type: truncateText(review.meal_type, 20),
        price_range: truncateText(review.price_range, 40),
        rating: typeof review.rating === 'number' ? review.rating : null,
        title: truncateText(review.title, 140),
        visit_date: truncateText(review.visit_date, 40),
      })),
      totals: {
        google_review_total_count: googleReviewTotalCount,
        tabelog_review_total_count: unit.store.tabelog_review_count ?? null,
      },
    },
    representative_menus: pickRepresentativeMenus(unit.menus.menus, unit.menuGroups.menu_groups),
    store: {
      address_ja: unit.store.address?.ja ?? {},
      categories: unit.storeCategories?.categories ?? [],
      descript_ja: asText(unit.store.descript?.ja),
      name_ja: asText(unit.store.name?.ja),
      price_avg: asText(unit.store.price_avg),
      sub_descript_ja: asText(unit.store.sub_descript?.ja),
      summary_ja: asText(unit.store.summary?.ja),
      total_rating: unit.store.total_rating ?? null,
    },
    store_ref: getStoreRef(unit),
  }
}

function countMeaningfulReviews(args: {
  google: StoreContentInput['reviews']['google']
  tabelog: StoreContentInput['reviews']['tabelog']
}) {
  const minChars = 40
  const google = args.google.filter((r) => asText(r.review_text).length >= minChars).length
  const tabelog = args.tabelog.filter((r) => (asText(r.comment) || asText(r.title)).length >= minChars).length
  return { google, tabelog, total: google + tabelog }
}

function applyConservativeGuards(input: StoreContentInput, generated: any) {
  const reviewCounts = countMeaningfulReviews({
    google: input.reviews.google,
    tabelog: input.reviews.tabelog,
  })

  const hasOtherSignals =
    (input.ratings?.length ?? 0) > 0 ||
    (input.representative_menus?.length ?? 0) > 0 ||
    (input.menu_groups?.length ?? 0) > 0

  // If evidence is weak, never allow a confident score.
  if (reviewCounts.total < 3 && !hasOtherSignals) {
    return {
      ...generated,
      ai_rating: null,
      ai_rating_confidence_score: Math.min(0.25, Number(generated.ai_rating_confidence_score ?? 0) || 0),
      ai_rating_reason_ja: generated.ai_rating_reason_ja || 'データ不足のため評価できません。',
      notice_ja: [],
    }
  }

  if (reviewCounts.total < 3) {
    const nextConfidence = Math.min(0.4, Number(generated.ai_rating_confidence_score ?? 0) || 0)
    return {
      ...generated,
      ai_rating_confidence_score: nextConfidence,
      ai_rating_reason_ja:
        generated.ai_rating_reason_ja || 'レビューが少ないため保守的に評価しています。',
    }
  }

  return generated
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

async function writeErrorJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

export async function runStoreContentPipeline(
  options: StoreContentRunOptions = {},
): Promise<StoreContentSummary> {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const generationModel =
    ENV.STORE_CONTENT_GENERATE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const translationModel =
    ENV.STORE_TRANS_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL)
  const bundledInputDataRoot = await resolveBundleInputDataRoot(
    REPO_ROOT,
    options.bundleKey,
  )
  const inputDataRoot =
    bundledInputDataRoot ??
    (await resolveLatestRunRoot(DEFAULT_INPUT_DATA_ROOT))
  if (!inputDataRoot) {
    throw new Error(`Missing input_data run under ${DEFAULT_INPUT_DATA_ROOT}`)
  }
  const categorizationDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'categorization',
    options.bundleKey,
  )
  const categorizationRoot = await resolveLatestRunRoot(
    categorizationDatasetRoot,
  )
  const outputDatasetRoot = resolveBundledOutputDatasetRoot(
    AI_ROOT,
    'store_contents',
    options.bundleKey,
  )
  const outputRoot = path.join(outputDatasetRoot, formatTimestamp(new Date()))
  const extractRoot = await resolveLatestRunRoot(DEFAULT_EXTRACT_ROOT)
  const entries = await readdir(inputDataRoot, { withFileTypes: true })
  const allStoreDirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const { start, end } = resolveStoreContentRange({
    end: options.end,
    start: options.start,
  })

  const selectedStoreDirNames = (options.storeDirNames?.length ? options.storeDirNames : allStoreDirNames).slice(
    start - 1,
    end,
  )

  const client = createLLMClient(provider)
  const translationService = new StoreContentService(client, generationModel, translationModel)
  const storeAiService = new StoreAiService(client, generationModel)
  const batchSize = Math.max(1, options.batchSize ?? ENV.BATCH_SIZE)
  const batches = chunkArray(selectedStoreDirNames, batchSize)
  let failed = 0
  let processed = 0
  let skipped = 0

  for (const [batchIndex, batch] of batches.entries()) {
    console.log('[store-content] batch started', {
      batch: batchIndex + 1,
      batchSize,
      stores: batch.length,
      totalBatches: batches.length,
    })

    const before = { failed, processed, skipped }

    await Promise.all(
      batch.map(async (storeDirName, batchOffset) => {
        const current = batchIndex * batchSize + batchOffset + 1

        console.log('[store-content] store started', {
          current,
          store: storeDirName,
          total: selectedStoreDirNames.length,
        })

        try {
          const unit = await loadUnit({
            categorizationRoot,
            dataizationRoot: inputDataRoot,
            extractRoot,
            inputDataRoot: inputDataRoot,
            storeDirName,
          })
          const input = buildStoreContentInput(unit)

          if (options.dryRun) {
            skipped += 1
            await writeJson(path.join(outputRoot, storeDirName, 'store_content.input.json'), input)
            console.log('[store-content] store dry-run snapshot written', {
              store: storeDirName,
            })
            return
          }

          const storeAiInput = buildStoreAiInputFromStoreContentInput({ input, storeDirName })
          const storeAiGenerated = await storeAiService.generate(storeAiInput)
          const rawGenerated = {
            descript_ja: storeAiGenerated.descript.ja,
            is_izakaya: storeAiGenerated.is_izakaya,
            is_izakaya_confidence_score: storeAiGenerated.is_izakaya_confidence_score,
            is_izakaya_reason_en: storeAiGenerated.is_izakaya_reason_en,
            sub_descript_ja: storeAiGenerated.sub_descript.ja,
            notice_ja: storeAiGenerated.notice.ja
              ? storeAiGenerated.notice.ja.split('\n').filter(Boolean).slice(0, 3)
              : [],
            summary_ja: storeAiGenerated.summary.ja,
            ai_rating: storeAiGenerated.rating.value,
            ai_rating_confidence_score: storeAiGenerated.rating.confidence_score,
            ai_rating_reason_ja: storeAiGenerated.rating.reason.ja,
          }
          const generated = applyConservativeGuards(input, rawGenerated)

          const [name, descript, subDescript, summary, notice, address, ratingReason] = await Promise.all([
            translationService.translateField({ field: 'name', sourceText: input.store.name_ja }),
            translationService.translateField({ field: 'descript', sourceText: generated.descript_ja }),
            translationService.translateField({ field: 'descript', sourceText: generated.sub_descript_ja }),
            translationService.translateField({ field: 'summary', sourceText: generated.summary_ja }),
            translationService.translateNotice(generated.notice_ja),
            translationService.translateAddress(input.store.address_ja),
            translationService.translateField({ field: 'summary', sourceText: generated.ai_rating_reason_ja }),
          ])

          const output: StoreContentOutput = {
            address,
            ai_rating: {
              confidence_score: generated.ai_rating_confidence_score,
              reason: {
                ja: generated.ai_rating_reason_ja,
                en: asText(ratingReason.en),
                ko: asText(ratingReason.ko),
              },
              value: generated.ai_rating,
            },
            is_izakaya: Boolean(generated.is_izakaya),
            is_izakaya_confidence_score:
              typeof generated.is_izakaya_confidence_score === 'number' &&
              Number.isFinite(generated.is_izakaya_confidence_score)
                ? Math.max(
                    0,
                    Math.min(1, generated.is_izakaya_confidence_score),
                  )
                : 0,
            is_izakaya_reason_en: asText(generated.is_izakaya_reason_en),
            tags: storeAiGenerated.tags,
            descript: {
              ja: generated.descript_ja,
              en: asText(descript.en),
              ko: asText(descript.ko),
            },
            meta: {
              generated_at: new Date().toISOString(),
              generation_model: generationModel,
              sources: [
                'store.payload.json',
                'menu_groups.payload.json',
                'menus.payload.json',
                'payments.payload.json',
                'ratings.payload.json',
                'tabelog_reviews.json',
                'google_extract.json',
                'store_categories.ai.json',
              ],
              translation_model: translationModel,
            },
            name: {
              ja: input.store.name_ja,
              en: asText(name.en),
              ko: asText(name.ko),
            },
            notice: {
              en: notice.en,
              ja: notice.ja,
              ko: notice.ko,
            },
            store_ref: input.store_ref,
            sub_descript: {
              ja: generated.sub_descript_ja,
              en: asText(subDescript.en),
              ko: asText(subDescript.ko),
            },
            summary: {
              ja: generated.summary_ja,
              en: asText(summary.en),
              ko: asText(summary.ko),
            },
          }

          await writeJson(path.join(outputRoot, storeDirName, 'store_content.ai.json'), output)
          processed += 1
          console.log('[store-content] store completed', {
            descriptJaLength: output.descript.ja.length,
            store: storeDirName,
            summaryJaLength: output.summary.ja.length,
          })
        } catch (error) {
          failed += 1
          const isJsonParseError = error instanceof StoreContentJsonParseError
          const debugPayload = {
            error: {
              cause:
                error instanceof Error
                  ? error.cause instanceof Error
                    ? {
                        message: error.cause.message,
                        name: error.cause.name,
                        stack: error.cause.stack,
                      }
                    : error.cause ?? null
                  : null,
              message: error instanceof Error ? error.message : String(error),
              name: error instanceof Error ? error.name : 'Error',
              response:
                isJsonParseError && typeof error.response === 'string'
                  ? error.response
                  : null,
              stage:
                isJsonParseError && typeof error.stage === 'string'
                  ? error.stage
                  : null,
              stack: error instanceof Error ? error.stack : null,
            },
            store: storeDirName,
            timestamps: {
              at: new Date().toISOString(),
            },
          }

          await writeErrorJson(
            path.join(outputRoot, storeDirName, 'store_content.error.json'),
            debugPayload,
          )
          console.error('[store-content] store failed', {
            error: error instanceof Error ? error.message : String(error),
            store: storeDirName,
            stage: isJsonParseError ? error.stage : undefined,
          })
        }
      }),
    )

    console.log('[store-content] batch completed', {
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

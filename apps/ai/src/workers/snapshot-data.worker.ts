import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

type SnapshotRunOptions = {
  end?: number
  start?: number
  storeDirNames?: string[]
}

type LocalizedText = {
  en?: string | null
  ja?: string | null
  ko?: string | null
}

type StorePayload = {
  address?: {
    ja?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
  } | null
  avg_price?: number | null
  descript?: LocalizedText | null
  genres?: string[] | null
  google_url?: string | null
  name?: LocalizedText | null
  price_avg?: string | null
  slug?: string | null
  sub_descript?: LocalizedText | null
  summary?: LocalizedText | null
  tabelog_store_id?: string | null
  total_rating?: number | null
}

type MenuGroupPayload = {
  menu_groups?: Array<{
    description?: LocalizedText | null
    key: string
    name?: LocalizedText | null
    order?: number | null
  }>
}

type MenusPayload = {
  menus?: Array<{
    description?: LocalizedText | null
    group_key?: string | null
    is_signature?: boolean | null
    key: string
    order?: number | null
    price_amount?: number | null
    price_text?: string | null
    title?: LocalizedText | null
    type?: string | null
  }>
}

type RatingsPayload = {
  ratings?: Array<{
    ratings?: number | null
    type?: string | null
    vote_count?: number | null
  }>
}

type SeatsPayload = {
  seats?: Array<{
    type?: string | null
  }>
}

type PaymentsPayload = {
  payments?: Array<{
    descript?: string | null
    type?: string | null
    value?: string | null
  }>
}

type TabelogReviewsPayload = {
  comments?: Array<{
    comment?: string | null
    meal_type?: string | null
    price_range?: string | null
    rating?: number | null
    title?: string | null
    visit_date?: string | null
  }>
}

type GoogleExtractPayload = {
  image_urls?: string[] | null
  popular_times?: {
    days?: Array<{
      day?: string | null
      entries?: Array<{
        day?: string | null
        hour?: number | null
        kind?: string | null
        percent?: number | null
      }>
    }>
  } | null
  review_count?: number | null
  reviews?: Array<{
    author_meta?: string | null
    rating_aria_label?: string | null
    review_date?: string | null
    review_text?: string | null
  }>
  store_ref?: {
    list_area_code?: string | null
    tabelog_store_id?: string | null
  } | null
  tabelog_store_id?: string | null
}

type SnapshotStore = {
  storeDirName: string
  tabelogStoreId: string | null
}

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const REPO_ROOT = path.resolve(dirname, '../../../../')
const INPUT_DATA_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/input_data')
const SNAPSHOT_ROOT = path.join(REPO_ROOT, 'apps/ai/inputs/snapshot')
const STORE_EVAL_CONFIG_PATH = path.join(
  REPO_ROOT,
  'apps/ai/inputs/store_eval_config.json',
)

type SnapshotSectionConfig = {
  enabled?: boolean
  limit?: number
}

type SnapshotMenuConfig = SnapshotSectionConfig & {
  exclude_types?: string[]
  include_types?: string[]
}

type SnapshotPopularTimesConfig = {
  enabled?: boolean
  peak_hours_limit?: number
}

type SnapshotImagesConfig = {
  enabled?: boolean
  google_image_urls_limit?: number
}

type StoreEvalConfig = {
  google_reviews?: SnapshotSectionConfig
  images?: SnapshotImagesConfig
  menu_groups?: SnapshotSectionConfig
  payments?: SnapshotSectionConfig
  popular_times?: SnapshotPopularTimesConfig
  ratings?: SnapshotSectionConfig
  representative_menus?: SnapshotMenuConfig
  seats?: {
    enabled?: boolean
  }
  store_profile?: {
    enabled?: boolean
  }
  tabelog_reviews?: SnapshotSectionConfig
}

type NormalizedStoreEvalConfig = {
  google_reviews: {
    enabled: boolean
    limit: number
  }
  images: {
    enabled: boolean
    google_image_urls_limit: number
  }
  menu_groups: {
    enabled: boolean
    limit: number
  }
  payments: {
    enabled: boolean
    limit: number
  }
  popular_times: {
    enabled: boolean
    peak_hours_limit: number
  }
  ratings: {
    enabled: boolean
    limit: number
  }
  representative_menus: {
    enabled: boolean
    exclude_types: string[]
    include_types: string[]
    limit: number
  }
  seats: {
    enabled: boolean
  }
  store_profile: {
    enabled: boolean
  }
  tabelog_reviews: {
    enabled: boolean
    limit: number
  }
}

const DEFAULT_STORE_EVAL_CONFIG: NormalizedStoreEvalConfig = {
  google_reviews: {
    enabled: true,
    limit: 12,
  },
  images: {
    enabled: true,
    google_image_urls_limit: 5,
  },
  menu_groups: {
    enabled: true,
    limit: 16,
  },
  payments: {
    enabled: true,
    limit: 20,
  },
  popular_times: {
    enabled: true,
    peak_hours_limit: 10,
  },
  ratings: {
    enabled: true,
    limit: 20,
  },
  representative_menus: {
    enabled: true,
    exclude_types: [],
    include_types: ['food', 'party', 'drink'],
    limit: 24,
  },
  seats: {
    enabled: true,
  },
  store_profile: {
    enabled: true,
  },
  tabelog_reviews: {
    enabled: true,
    limit: 12,
  },
}

export async function runSnapshotDataWorker(options: SnapshotRunOptions = {}) {
  const inputRunDir = await resolveLatestDatedDirectory(INPUT_DATA_ROOT)
  if (!inputRunDir) {
    throw new Error(`Missing input_data run under ${INPUT_DATA_ROOT}`)
  }

  await mkdir(SNAPSHOT_ROOT, { recursive: true })
  const outputRunDir = await createRunDir(SNAPSHOT_ROOT)
  const stores = await selectStores(inputRunDir, options)
  const startedAt = new Date().toISOString()
  const config = await loadStoreEvalConfig()

  console.log('[snapshot-data] worker started', {
    configPath: STORE_EVAL_CONFIG_PATH,
    inputRoot: inputRunDir,
    outputRoot: outputRunDir,
    selectedStores: stores.length,
    start: options.start ?? 0,
    end: options.end ?? null,
    stores: options.storeDirNames ?? [],
  })

  for (const store of stores) {
    const inputStoreDir = path.join(inputRunDir, store.storeDirName)
    const outputStoreDir = path.join(outputRunDir, store.storeDirName)
    await mkdir(outputStoreDir, { recursive: true })

    const storePayload = await readJsonFile<StorePayload>(path.join(inputStoreDir, 'store.payload.json'), {})
    const menuGroupsPayload = await readJsonFile<MenuGroupPayload>(
      path.join(inputStoreDir, 'menu_groups.payload.json'),
      {},
    )
    const menusPayload = await readJsonFile<MenusPayload>(path.join(inputStoreDir, 'menus.payload.json'), {})
    const ratingsPayload = await readJsonFile<RatingsPayload>(path.join(inputStoreDir, 'ratings.payload.json'), {})
    const seatsPayload = await readJsonFile<SeatsPayload>(path.join(inputStoreDir, 'seats.payload.json'), {})
    const paymentsPayload = await readJsonFile<PaymentsPayload>(
      path.join(inputStoreDir, 'payments.payload.json'),
      {},
    )
    const tabelogReviewsPayload = await readJsonFile<TabelogReviewsPayload>(
      path.join(inputStoreDir, 'tabelog_reviews.json'),
      {},
    )
    const googleExtractPayload = await readJsonFile<GoogleExtractPayload>(
      path.join(inputStoreDir, 'google_extract.json'),
      {},
    )

    const groupNameByKey = new Map(
      (menuGroupsPayload.menu_groups ?? []).map((group) => [
        group.key,
        normalizeText(group.name?.ja) ?? normalizeText(group.name?.en) ?? '',
      ]),
    )

    const featureInput = {
      generated_at: startedAt,
      store_ref: {
        store_dir_name: store.storeDirName,
        tabelog_store_id:
          normalizeText(storePayload.tabelog_store_id) ??
          normalizeText(googleExtractPayload.tabelog_store_id) ??
          normalizeText(googleExtractPayload.store_ref?.tabelog_store_id),
        list_area_code: normalizeText(googleExtractPayload.store_ref?.list_area_code),
      },
      ...(config.store_profile.enabled
        ? {
            store_profile: {
              slug: normalizeText(storePayload.slug),
              name_ja: normalizeText(storePayload.name?.ja),
              genres: normalizeStringArray(storePayload.genres),
              descript_ja: normalizeText(storePayload.descript?.ja),
              sub_descript_ja: normalizeText(storePayload.sub_descript?.ja),
              summary_ja: normalizeText(storePayload.summary?.ja),
              price_avg: normalizeText(storePayload.price_avg),
              avg_price:
                typeof storePayload.avg_price === 'number'
                  ? storePayload.avg_price
                  : null,
              total_rating:
                typeof storePayload.total_rating === 'number'
                  ? storePayload.total_rating
                  : null,
              address_ja: storePayload.address?.ja ?? null,
              google_url: normalizeText(storePayload.google_url),
            },
          }
        : {}),
      ...(config.ratings.enabled
        ? {
            ratings: (ratingsPayload.ratings ?? [])
              .map((item) => ({
                score: typeof item.ratings === 'number' ? item.ratings : null,
                type: normalizeText(item.type),
                vote_count:
                  typeof item.vote_count === 'number' ? item.vote_count : null,
              }))
              .filter((item) => item.type != null && item.score != null)
              .slice(0, config.ratings.limit),
          }
        : {}),
      ...(config.seats.enabled
        ? {
            seats: buildSeatSummary(seatsPayload),
          }
        : {}),
      ...(config.payments.enabled
        ? {
            payments: (paymentsPayload.payments ?? [])
              .map((item) => ({
                descript: normalizeText(item.descript),
                type: normalizeText(item.type),
                value: normalizeText(item.value),
              }))
              .filter(
                (item) =>
                  item.type != null ||
                  item.value != null ||
                  item.descript != null,
              )
              .slice(0, config.payments.limit),
          }
        : {}),
      ...(config.menu_groups.enabled
        ? {
            menu_groups: (menuGroupsPayload.menu_groups ?? [])
              .slice()
              .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
              .slice(0, config.menu_groups.limit)
              .map((group) => ({
                description_ja: normalizeText(group.description?.ja),
                key: group.key,
                name_ja: normalizeText(group.name?.ja),
                order: group.order ?? 0,
              })),
          }
        : {}),
      ...(config.representative_menus.enabled
        ? {
            representative_menus: selectRepresentativeMenus(
              menusPayload,
              groupNameByKey,
              config.representative_menus,
            )
              .slice(0, config.representative_menus.limit)
              .map((menu) => ({
                description_ja: normalizeText(menu.description?.ja),
                group_key: normalizeText(menu.group_key),
                group_name_ja: menu.group_key
                  ? groupNameByKey.get(menu.group_key) ?? null
                  : null,
                is_signature: Boolean(menu.is_signature),
                key: menu.key,
                order: menu.order ?? 0,
                price_amount:
                  typeof menu.price_amount === 'number'
                    ? menu.price_amount
                    : null,
                price_text: normalizeText(menu.price_text),
                title_ja: normalizeText(menu.title?.ja),
                type: normalizeMenuType(menu.type),
              })),
          }
        : {}),
      ...(config.tabelog_reviews.enabled
        ? {
            tabelog_reviews: (tabelogReviewsPayload.comments ?? [])
              .slice(0, config.tabelog_reviews.limit)
              .map((review) => ({
                comment: truncate(normalizeText(review.comment), 420),
                meal_type: normalizeText(review.meal_type),
                price_range: normalizeText(review.price_range),
                rating:
                  typeof review.rating === 'number' ? review.rating : null,
                title: truncate(normalizeText(review.title), 140),
                visit_date: normalizeText(review.visit_date),
              })),
          }
        : {}),
      ...(config.google_reviews.enabled
        ? {
            google_reviews: (googleExtractPayload.reviews ?? [])
              .slice(0, config.google_reviews.limit)
              .map((review) => ({
                author_meta: normalizeText(review.author_meta),
                rating_aria_label: normalizeText(review.rating_aria_label),
                review_date: normalizeText(review.review_date),
                review_text: truncate(normalizeText(review.review_text), 420),
              })),
          }
        : {}),
      ...(config.popular_times.enabled
        ? {
            popular_times: buildPopularTimesSnapshot(
              googleExtractPayload,
              config.popular_times.peak_hours_limit,
            ),
          }
        : {}),
      ...(config.images.enabled
        ? {
            images: {
              google_image_urls: normalizeStringArray(
                googleExtractPayload.image_urls,
              ).slice(0, config.images.google_image_urls_limit),
            },
          }
        : {}),
    }

    await writeJson(path.join(outputStoreDir, 'feature_input.json'), featureInput)
    await writeJson(path.join(outputStoreDir, 'manifest.json'), {
      config_path: path.relative(REPO_ROOT, STORE_EVAL_CONFIG_PATH),
      generated_at: startedAt,
      input_store_dir: path.relative(REPO_ROOT, inputStoreDir),
      output_file: path.relative(REPO_ROOT, path.join(outputStoreDir, 'feature_input.json')),
      store_ref: featureInput.store_ref,
    })

    console.log('[snapshot-data] built snapshot', {
      storeDirName: store.storeDirName,
      tabelogStoreId: store.tabelogStoreId,
      googleReviews: featureInput.google_reviews?.length ?? 0,
      menus: featureInput.representative_menus?.length ?? 0,
      tabelogReviews: featureInput.tabelog_reviews?.length ?? 0,
    })
  }

  await writeJson(path.join(outputRunDir, 'manifest.json'), {
    generated_at: startedAt,
    input_root: inputRunDir,
    output_root: outputRunDir,
    total_stores: stores.length,
    stores: stores.map((store) => ({
      store_dir_name: store.storeDirName,
      tabelog_store_id: store.tabelogStoreId,
    })),
  })

  const result = {
    inputRoot: inputRunDir,
    outputRoot: outputRunDir,
    stores: stores.length,
  }

  console.log('[snapshot-data] worker completed', result)
  return result
}

async function selectStores(inputRunDir: string, options: SnapshotRunOptions): Promise<SnapshotStore[]> {
  const entries = await readdir(inputRunDir, { withFileTypes: true })
  const dirNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const filtered = options.storeDirNames?.length
    ? dirNames.filter((name) => options.storeDirNames?.includes(name))
    : dirNames
  const start = options.start ?? 0
  const end = options.end == null ? filtered.length : Math.min(options.end, filtered.length)
  const selected = filtered.slice(start, end)

  const stores = await Promise.all(
    selected.map(async (storeDirName) => {
      const storePayload = await readJsonFile<StorePayload>(path.join(inputRunDir, storeDirName, 'store.payload.json'), {})
      return {
        storeDirName,
        tabelogStoreId: normalizeText(storePayload.tabelog_store_id),
      }
    }),
  )

  return stores
}

function buildSeatSummary(seatsPayload: SeatsPayload) {
  const counts = new Map<string, number>()

  for (const seat of seatsPayload.seats ?? []) {
    const type = normalizeText(seat.type)
    if (!type) continue
    counts.set(type, (counts.get(type) ?? 0) + 1)
  }

  return {
    counts: Object.fromEntries(Array.from(counts.entries()).sort(([left], [right]) => left.localeCompare(right))),
    types: Array.from(counts.keys()).sort(),
  }
}

function selectRepresentativeMenus(
  menusPayload: MenusPayload,
  groupNameByKey: Map<string, string>,
  menuConfig: NormalizedStoreEvalConfig['representative_menus'],
) {
  const allowedTypes = new Set(
    menuConfig.include_types.map((type) => normalizeMenuType(type)),
  )
  const excludedTypes = new Set(
    menuConfig.exclude_types.map((type) => normalizeMenuType(type)),
  )

  return (menusPayload.menus ?? [])
    .filter((menu) => {
      const type = normalizeMenuType(menu.type)
      return allowedTypes.has(type) && !excludedTypes.has(type)
    })
    .slice()
    .sort((left, right) => {
      const leftSignature = left.is_signature ? 1 : 0
      const rightSignature = right.is_signature ? 1 : 0
      if (leftSignature !== rightSignature) return rightSignature - leftSignature

      const leftHasDescription = normalizeText(left.description?.ja) ? 1 : 0
      const rightHasDescription = normalizeText(right.description?.ja) ? 1 : 0
      if (leftHasDescription !== rightHasDescription) return rightHasDescription - leftHasDescription

      const leftGroup = left.group_key ? groupNameByKey.get(left.group_key) ?? '' : ''
      const rightGroup = right.group_key ? groupNameByKey.get(right.group_key) ?? '' : ''
      if (leftGroup !== rightGroup) return leftGroup.localeCompare(rightGroup)

      return (left.order ?? 0) - (right.order ?? 0)
    })
}

function buildPopularTimesSnapshot(
  googleExtractPayload: GoogleExtractPayload,
  peakHoursLimit: number,
) {
  const days = (googleExtractPayload.popular_times?.days ?? []).map((day) => ({
    day: normalizeText(day.day),
    entries: (day.entries ?? [])
      .filter(
        (entry) =>
          normalizeText(entry.kind) === 'hour' &&
          typeof entry.hour === 'number' &&
          typeof entry.percent === 'number' &&
          entry.percent > 0,
      )
      .map((entry) => ({
        hour: entry.hour as number,
        percent: entry.percent as number,
      })),
  }))

  const peakHours = days
    .flatMap((day) =>
      day.entries.map((entry) => ({
        day: day.day,
        hour: entry.hour,
        percent: entry.percent,
      })),
    )
    .sort((left, right) => right.percent - left.percent)
    .slice(0, peakHoursLimit)

  return {
    days: days.filter((day) => day.entries.length > 0),
    peak_hours: peakHours,
    review_count: typeof googleExtractPayload.review_count === 'number' ? googleExtractPayload.review_count : null,
  }
}

async function resolveLatestDatedDirectory(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return null
    }

    return path.join(rootDir, datedDirs[datedDirs.length - 1] as string)
  } catch {
    return null
  }
}

async function createRunDir(rootDir: string): Promise<string> {
  await mkdir(rootDir, { recursive: true })
  const timestamp = formatTimestamp(new Date())
  const runDir = path.join(rootDir, timestamp)
  await mkdir(runDir, { recursive: true })
  return runDir
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function loadStoreEvalConfig(): Promise<NormalizedStoreEvalConfig> {
  const raw = await readJsonFile<StoreEvalConfig>(
    STORE_EVAL_CONFIG_PATH,
    DEFAULT_STORE_EVAL_CONFIG,
  )

  return {
    google_reviews: {
      ...DEFAULT_STORE_EVAL_CONFIG.google_reviews,
      ...raw.google_reviews,
    },
    images: {
      ...DEFAULT_STORE_EVAL_CONFIG.images,
      ...raw.images,
    },
    menu_groups: {
      ...DEFAULT_STORE_EVAL_CONFIG.menu_groups,
      ...raw.menu_groups,
    },
    payments: {
      ...DEFAULT_STORE_EVAL_CONFIG.payments,
      ...raw.payments,
    },
    popular_times: {
      ...DEFAULT_STORE_EVAL_CONFIG.popular_times,
      ...raw.popular_times,
    },
    ratings: {
      ...DEFAULT_STORE_EVAL_CONFIG.ratings,
      ...raw.ratings,
    },
    representative_menus: {
      ...DEFAULT_STORE_EVAL_CONFIG.representative_menus,
      ...raw.representative_menus,
      exclude_types:
        raw.representative_menus?.exclude_types ??
        DEFAULT_STORE_EVAL_CONFIG.representative_menus.exclude_types,
      include_types:
        raw.representative_menus?.include_types ??
        DEFAULT_STORE_EVAL_CONFIG.representative_menus.include_types,
    },
    seats: {
      ...DEFAULT_STORE_EVAL_CONFIG.seats,
      ...raw.seats,
    },
    store_profile: {
      ...DEFAULT_STORE_EVAL_CONFIG.store_profile,
      ...raw.store_profile,
    },
    tabelog_reviews: {
      ...DEFAULT_STORE_EVAL_CONFIG.tabelog_reviews,
      ...raw.tabelog_reviews,
    },
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeFile(filePath, JSON.stringify(value, null, 2), 'utf-8')
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => normalizeText(item))
    .filter((item): item is string => item != null)
}

function truncate(value: string | null, maxLength: number): string | null {
  if (!value) return null
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value
}

function formatTimestamp(date: Date): string {
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  return `${year}${month}${day}_${hour}${minute}${second}`
}

function normalizeMenuType(value: unknown): 'food' | 'party' | 'drink' {
  if (value === 'party') return 'party'
  if (value === 'drink') return 'drink'
  return 'food'
}

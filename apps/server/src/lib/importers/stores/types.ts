export type ImportAssetCategory = 'main' | 'menu' | 'seat'

export type ImportAdapterPaths = {
  cleanupImagesRoot: string
  extractRoot: string
  repoRoot: string
}

export type RichTextSegment = {
  text?: string | null
  [key: string]: unknown
}

export type ExtractStorePayload = {
  store: {
    crawl?: {
      crawled_at?: string | null
    }
    description?: string | null
    genres?: string[]
    instagram?: string | null
    opened_date?: string | null
    payment_methods?: string[]
    ratings?: unknown[]
    store_id: string
    store_name?: string | null
    sub_description?: string | null
    tags?: string[]
    [key: string]: unknown
  }
}

export type ExtractMenuPayload = {
  crawl?: {
    crawled_at?: string | null
  }
  menu: ExtractMenuRecord[]
  store_id: string
}

export type ExtractMenuRecord = {
  description?: string | null
  group?: string | null
  group_description?: RichTextSegment[] | null
  image_url?: string | null
  including_tax?: string | null
  is_signature?: boolean | null
  price?: string | null
  title?: string | null
  type?: string | null
  [key: string]: unknown
}

export type ExtractReviewsPayload = {
  comments: ExtractReviewRecord[]
  crawl?: {
    crawled_at?: string | null
  }
  store_id: string
}

export type ExtractReviewRecord = {
  comment?: string | null
  detail_url?: string | null
  meal_type?: string | null
  price_people?: string | null
  price_range?: string | null
  rating?: number | null
  review_id?: string | null
  title?: string | null
  user_name?: string | null
  user_profile_url?: string | null
  visit_date?: string | null
  [key: string]: unknown
}

export type ImportAssetRef = {
  absolutePath: string
  category: ImportAssetCategory
  extension: string
  fileName: string
  fileStem: string
  relativePath: string
}

export type StoreImportSourcePaths = {
  assetDirName: string
  cleanupImagesDir: string
  menuFile: string
  reviewsFile: string
  storeDirName: string
  storeFile: string
}

export type StoreImportGroupInput = {
  description: RichTextSegment[]
  key: string
  name: string
  order: number
  slug: string
}

export type StoreImportMenuInput = {
  currency: 'JPY'
  description: string | null
  groupKey: string | null
  image: ImportAssetRef | null
  imageStem: string | null
  isSignature: boolean
  key: string
  order: number
  priceAmount: number | null
  priceNote: string | null
  priceText: string | null
  raw: ExtractMenuRecord
  title: string
  type: 'food' | 'party' | 'drink' | 'info'
}

export type StoreImportReviewInput = {
  key: string
  raw: ExtractReviewRecord
  reviewId: string | null
}

export type StoreImportUnit = {
  assets: {
    byCategory: Record<ImportAssetCategory, ImportAssetRef[]>
    byStem: Record<string, ImportAssetRef[]>
  }
  crawl: {
    crawledAt: string | null
  }
  menus: StoreImportMenuInput[]
  paths: StoreImportSourcePaths
  raw: {
    menu: ExtractMenuPayload
    reviews: ExtractReviewsPayload
    store: ExtractStorePayload
  }
  reviews: StoreImportReviewInput[]
  store: ExtractStorePayload['store']
  storeDirName: string
  storeId: string
  storeSlug: string
  groups: StoreImportGroupInput[]
}

export type LocalizedTextSeed = {
  en?: string | null
  ja?: string | null
  ko?: string | null
}

export type StoreRefSeed = {
  store_id?: string | null
  tabelog_store_id?: string | null
}

export type GoogleExtractPopularTimeEntry = {
  current_percent?: number | null
  day?: string | null
  hour?: number | null
  kind?: string | null
  label?: string | null
  percent?: number | null
  usual_percent?: number | null
}

export type GoogleExtractPopularTimeDay = {
  day?: string | null
  entries?: GoogleExtractPopularTimeEntry[] | null
  label?: string | null
}

export type GoogleExtractOutput = {
  closure_notice?: {
    aria_label?: string | null
    is_closed?: boolean | null
    role?: string | null
    tag?: string | null
    text?: string | null
  } | null
  is_closed?: boolean | null
  popular_times?: {
    days?: GoogleExtractPopularTimeDay[] | null
  } | null
  query?: string | null
  place_rating?: number | null
  place_review_total_count?: number | null
  review_count?: number | null
  reviews?: Array<{
    author_meta?: string | null
    author_name?: string | null
    rating_aria_label?: string | null
    review_date?: string | null
    review_text?: string | null
  }> | null
  store_ref?: StoreRefSeed | null
  tabelog_store_id?: string | null
  url?: string | null
}

export type DataizationStorePayload = {
  address?: {
    en?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
    ja?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
    ko?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
  } | null
  avg_price?: number | null
  descript?: LocalizedTextSeed | null
  genres?: string[] | null
  google_place_id?: string | null
  lat?: string | null
  lng?: string | null
  name?: LocalizedTextSeed | null
  opened_date?: string | null
  price_avg?: string | null
  search_text?: LocalizedTextSeed | null
  search_token?: {
    en?: string[] | null
    ja?: string[] | null
    ko?: string[] | null
  } | null
  slug?: string | null
  sns?: {
    instagram?: string | null
  } | null
  sub_descript?: LocalizedTextSeed | null
  summary?: LocalizedTextSeed | null
  tabelog_store_id?: string | null
  telephone?: string | null
  thumbnail_url?: string | null
  tabelog_review_count?: number | null
  tabelog_url?: string | null
  total_rating?: number | null
}

export type DataizationPaymentsPayload = {
  payments: Array<{
    descript?: string | null
    type?: string | null
    value?: string | null
  }>
  store_ref?: StoreRefSeed
}

export type DataizationStoreOpeningHoursPayload = {
  store_opening_hours: Array<{
    closed?: boolean | null
    day_of_week?: string | number | null
    last_order?: {
      drink?: string | null
      food?: string | null
    } | null
    close_time?: string | null
    open_time?: string | null
  }>
  store_ref?: StoreRefSeed
}

export type DataizationStorePriceRangePayload = {
  store_price_range: Array<{
    max_price?: number | null
    min_price?: number | null
    order?: number | null
    price_level?: number | null
    vote?: number | null
  }>
  store_ref?: StoreRefSeed
}

export type DataizationRatingsPayload = {
  ratings: Array<{
    ratings?: number | null
    section?: string | null
    type?: string | null
  }>
  store_ref?: StoreRefSeed
}

export type DataizationMenuGroup = {
  description?: LocalizedTextSeed | null
  key: string
  name?: LocalizedTextSeed | null
  order?: number | null
  slug?: string | null
}

export type DataizationMenu = {
  currency?: string | null
  description?: LocalizedTextSeed | null
  group_key?: string | null
  is_signature?: boolean | null
  key: string
  order: number
  price_amount?: number | null
  price_note?: string | null
  price_text?: string | null
  thumbnail_url?: string | null
  title?: LocalizedTextSeed | null
  type: 'food' | 'party' | 'drink' | 'info'
}

export type DataizationSeatsPayload = {
  seats: Array<{
    key: string
    thumbnail_url?: string | null
    type?: string | null
  }>
  store_ref?: StoreRefSeed
}

export type DataizationMenuImagesPayload = {
  menu_images: Array<{
    caption?: LocalizedTextSeed | null
    file_name: string
    file_path: string
    file_stem: string
    is_tumbnail?: boolean | null
    menu_key: string
    order: number
    relative_path: string
    source: string
    type: 'thumbnail' | 'menu'
  }>
  store_ref?: StoreRefSeed
}

export type AiStoreContentOutput = {
  address?: {
    en?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
    ja?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
    ko?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
  } | null
  descript?: LocalizedTextSeed | null
  is_izakaya?: boolean | null
  is_izakaya_confidence_score?: number | null
  is_izakaya_reason_en?: string | null
  meta?: Record<string, unknown> | null
  name?: LocalizedTextSeed | null
  notice?: LocalizedTextSeed | null
  store_ref?: StoreRefSeed
  summary?: LocalizedTextSeed | null
}

export type AiMenuFieldOutput = LocalizedTextSeed & {
  source_ja?: string | null
}

export type AiMenusOutput = {
  menus: Array<{
    currency?: string | null
    description?: AiMenuFieldOutput | null
    group_key?: string | null
    is_signature?: boolean | null
    key: string
    order: number
    price_amount?: number | null
    price_note?: string | null
    price_text?: string | null
    thumbnail_url?: string | null
    title?: AiMenuFieldOutput | null
    type: 'food' | 'party' | 'drink' | 'info'
  }>
  meta?: Record<string, unknown> | null
  store_ref?: StoreRefSeed
}

export type AiMenuGroupsOutput = {
  menu_groups: Array<{
    description?: AiMenuFieldOutput | null
    key: string
    name?: AiMenuFieldOutput | null
    order?: number | null
    slug?: string | null
  }>
  meta?: Record<string, unknown> | null
  store_ref?: StoreRefSeed
}

export type AiStoreCategoriesOutput = {
  categories?: string[] | null
  store_ref?: StoreRefSeed
}

export type AiStoreLocationCategoriesOutput = {
  categories?: string[] | null
  store_ref?: StoreRefSeed
}

export type AiMenuCategoriesOutput = {
  menu_categories: Array<{
    categories?: string[] | null
    menu_key: string
  }>
  store_ref?: StoreRefSeed
}

export type AiSeatCategoriesOutput = {
  seat_categories: Array<{
    categories?: string[] | null
    seat_key: string
  }>
  store_ref?: StoreRefSeed
}

export type MergedStoreSeedGroup = {
  description: LocalizedTextSeed
  key: string
  name: LocalizedTextSeed
  order: number
  slug: string
}

export type MergedStoreSeedMenu = {
  categorySlugs: string[]
  currency: string
  description: LocalizedTextSeed
  groupKey: string | null
  isSignature: boolean
  key: string
  order: number
  priceAmount: number | null
  priceNote: string | null
  priceText: string | null
  thumbnailUrl: string | null
  title: LocalizedTextSeed
  type: 'food' | 'party' | 'drink' | 'info'
}

export type MergedStoreSeedSeat = {
  categorySlugs: string[]
  image: ImportAssetRef | null
  key: string
  thumbnailUrl: string | null
  type: string | null
}

export type MergedStoreSeedUnit = {
  aiMeta: {
    menuContent?: Record<string, unknown> | null
    storeContent?: AiStoreContentOutput | null
  }
  mainImages: ImportAssetRef[]
  menuImagesByMenuKey: Map<string, DataizationMenuImagesPayload['menu_images']>
  menuGroups: MergedStoreSeedGroup[]
  menus: MergedStoreSeedMenu[]
  payments: Array<{
    descript: string | null
    type: string | null
    value: string | null
  }>
  ratings: Array<{
    ratings: number | null
    section: string | null
    type: string | null
  }>
  popularTimes: Array<{
    dayOfWeek: number
    hour: number
    occupancyPercent: number
  }>
  seatCategorySlugsByKey: Map<string, string[]>
  seats: MergedStoreSeedSeat[]
  storeOpeningHours: Array<{
    closed: boolean
    closeTime: string | null
    dayOfWeek: string | null
    lastOrder: {
      drink: string | null
      food: string | null
    }
    openTime: string | null
  }>
  storePriceRange: Array<{
    maxPrice: number | null
    minPrice: number | null
    order: number | null
    priceLevel: number | null
    vote: number | null
  }>
  storeSpecialHours: Array<{
    closed: boolean
    closeTime: string | null
    dayOfWeek: number | null
    lastOrder: string | null
    openTime: string | null
  }>
  store: {
    address: {
      en: {
        address_country?: string | null
        address_locality?: string | null
        address_region?: string | null
        postal_code?: string | null
        street_address?: string | null
      }
      ja: {
        address_country?: string | null
        address_locality?: string | null
        address_region?: string | null
        postal_code?: string | null
        street_address?: string | null
      }
      ko: {
        address_country?: string | null
        address_locality?: string | null
        address_region?: string | null
        postal_code?: string | null
        street_address?: string | null
      }
    }
    avgPrice: number | null
    categories: string[]
    descript: LocalizedTextSeed
    genres: string[]
    googlePlaceId: string | null
    googlePlaceUrl: string | null
    googleRating: number | null
    googleReviewTotalCount: number | null
    isClosed: boolean | null
    lat: string
    lng: string
    name: LocalizedTextSeed
    openedDate: string | null
    locationCategories: string[]
    priceAvg: string | null
    searchText: LocalizedTextSeed
    searchToken: {
      en: string[]
      ja: string[]
      ko: string[]
    }
    slug: string
    sns: {
      instagram: string
    }
    subDescript: LocalizedTextSeed
    summary: LocalizedTextSeed
    notice: LocalizedTextSeed
    tabelogStoreId: string | null
    tabelogReviewCount: number | null
    tabelogUrl: string | null
    telephone: string | null
    thumbnailUrl: string | null
    totalRating: number | null
  }
  storeDirName: string
  storeRef: StoreRefSeed
}

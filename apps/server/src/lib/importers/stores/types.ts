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
  type: 'menu' | 'party'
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

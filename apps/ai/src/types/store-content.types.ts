import type { LocalizedText } from '@repo/types'

export type StoreRef = {
  store_id?: string | null
  tabelog_store_id?: string | null
}

export type StoreAddress = {
  address_country?: string | null
  address_locality?: string | null
  address_region?: string | null
  postal_code?: string | null
  street_address?: string | null
}

export type StorePayload = {
  address?: {
    en?: StoreAddress | null
    ja?: StoreAddress | null
    ko?: StoreAddress | null
  } | null
  descript?: LocalizedText | null
  name?: LocalizedText | null
  price_avg?: string | null
  store_ref?: StoreRef
  sub_descript?: LocalizedText | null
  summary?: LocalizedText | null
  tabelog_review_count?: number | null
  total_rating?: number | null
}

export type MenuPayload = {
  description?: LocalizedText | null
  group_key?: string | null
  is_signature?: boolean | null
  key: string
  order: number
  price_amount?: number | null
  price_text?: string | null
  title?: LocalizedText | null
  type: 'food' | 'party' | 'drink'
}

export type MenuGroup = {
  description?: LocalizedText | null
  key: string
  name?: LocalizedText | null
}

export type MenuGroupsPayload = {
  menu_groups: MenuGroup[]
  store_ref: StoreRef
}

export type MenusPayload = {
  menus: MenuPayload[]
  store_ref: StoreRef
}

export type RatingPayload = {
  ratings: Array<{
    ratings: number
    section?: string | null
    type: string
  }>
  store_ref: StoreRef
}

export type PaymentsPayload = {
  payments: Array<{
    descript?: string | null
    type: string
    value: string
  }>
  store_ref: StoreRef
}

export type StoreCategoriesOutput = {
  categories: string[]
  confidence?: number | null
  reasoning_summary?: string | null
  store_ref: StoreRef
}

export type RepresentativeMenu = {
  description_ja: string
  group_name_ja: string
  is_signature: boolean
  key: string
  price_text: string
  title_ja: string
  type: 'food' | 'party' | 'drink'
}

export type StoreContentInput = {
  menu_groups: Array<{
    description_ja: string
    key: string
    name_ja: string
  }>
  payments: Array<{
    label: string
    type: string
    value: string
  }>
  ratings: Array<{
    score: number
    type: string
  }>
  reviews: {
    google: Array<{
      rating_aria_label: string
      review_date: string
      review_text: string
    }>
    tabelog: Array<{
      comment: string
      meal_type: string
      price_range: string
      rating: number | null
      title: string
      visit_date: string
    }>
    totals: {
      google_review_total_count: number | null
      tabelog_review_total_count: number | null
    }
  }
  representative_menus: RepresentativeMenu[]
  store: {
    address_ja: StoreAddress
    categories: string[]
    descript_ja: string
    name_ja: string
    price_avg: string
    sub_descript_ja: string
    summary_ja: string
    total_rating: number | null
  }
  store_ref: StoreRef
}

export type StoreContentOutput = {
  address: {
    en: StoreAddress
    ja: StoreAddress
    ko: StoreAddress
    raw_response?: string | null
    valid_json?: boolean
  }
  ai_rating: {
    confidence_score: number
    reason: {
      en: string
      ja: string
      ko: string
    }
    value: number | null
  }
  is_izakaya: boolean
  is_izakaya_confidence_score: number
  is_izakaya_reason_en: string
  tags: LocalizedText[]
  descript: {
    en: string
    ja: string
    ko: string
  }
  meta: {
    generated_at: string
    generation_model: string
    sources: string[]
    translation_model: string
  }
  name: {
    en: string
    ja: string
    ko: string
  }
  notice: {
    en: string
    ja: string
    ko: string
  }
  store_ref: StoreRef
  sub_descript: {
    en: string
    ja: string
    ko: string
  }
  summary: {
    en: string
    ja: string
    ko: string
  }
}

export type StoreContentRunOptions = {
  batchSize?: number
  bundleKey?: string
  dryRun?: boolean
  end?: number
  force?: boolean
  provider?: 'localai' | 'openai'
  start?: number
  storeDirNames?: string[]
}

export type StoreContentSummary = {
  dryRun: boolean
  failed: number
  outputRoot: string
  processed: number
  skipped: number
  stores: number
}

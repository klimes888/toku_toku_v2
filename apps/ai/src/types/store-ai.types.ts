import type { LocalizedText } from '@repo/types'

export type StoreAiRunOptions = {
  batchSize?: number
  dryRun?: boolean
  end?: number
  provider?: 'localai' | 'openai'
  start?: number
  storeDirNames?: string[]
}

export type StoreAiStoreRef = {
  store_dir_name: string
  tabelog_store_id?: string | null
}

export type StoreAiInput = {
  store_ref: StoreAiStoreRef
  store_profile: {
    name_ja: string
    genres: string[]
    price_avg: string
    avg_price: number | null
    total_rating: number | null
    descript_ja: string
    sub_descript_ja: string
    summary_ja: string
  }
  ratings: Array<{
    type: string
    score: number
    vote_count: number | null
  }>
  reviews: {
    totals: {
      tabelog_review_total_count: number | null
      google_review_total_count: number | null
    }
    tabelog: Array<{
      rating: number | null
      meal_type: string
      visit_date: string
      title: string
      comment: string
    }>
    google: Array<{
      rating_aria_label: string
      review_date: string
      review_text: string
    }>
  }
  representative_menus: Array<{
    title_ja: string
    description_ja: string
    price_text: string
    type: 'food' | 'party' | 'drink'
  }>
}

export type StoreAiOutput = {
  meta: {
    generated_at: string
    model_name: string
    sources: string[]
  }
  store_ref: StoreAiStoreRef
  tags: LocalizedText[]
  rating: {
    value: number | null
    confidence_score: number
    reason: LocalizedText
  }
  is_izakaya: boolean
  is_izakaya_confidence_score: number
  is_izakaya_reason_en: string
  notice: LocalizedText
  descript: LocalizedText
  sub_descript: LocalizedText
  summary: LocalizedText
}

export type StoreAiSummary = {
  dryRun: boolean
  failed: number
  outputRoot: string
  processed: number
  skipped: number
  stores: number
}

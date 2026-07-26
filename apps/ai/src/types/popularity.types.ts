import type {
  PopularityOutput,
  TabelogRatings,
  GoogleReviewStats,
  PopularTimesStats,
  MenuDiversityStats,
  OtherFactors,
  QuantitativeScores,
  QualitativeAnalysis,
  SegmentScore,
} from '@repo/types'

export type { PopularityOutput, TabelogRatings, GoogleReviewStats, PopularTimesStats, MenuDiversityStats, OtherFactors, QuantitativeScores, QualitativeAnalysis, SegmentScore }

export type RankingSegmentRecord = {
  id: string
  name: string
  type: string
}

export type PopularityRunOptions = {
  batchSize?: number
  bundleKey?: string
  dryRun?: boolean
  end?: number
  provider?: 'localai' | 'openai'
  start?: number
  storeDirNames?: string[]
  aiEnabled?: boolean
}

export type PopularitySummary = {
  dryRun: boolean
  processed: number
  failed: number
  skipped: number
  outputRoot: string
  dataizationRoot: string
  googleExtractRoot: string | null
}

export type PopularityInput = {
  store_dir_name: string
  tabelog_store_id: string | null
  store: {
    name_ja?: string
    genres?: string[]
    price_avg?: number
    total_rating?: number
    sns?: Record<string, unknown>
  }
  ratings?: Array<{
    type: string
    ratings: number
    vote_count?: number
  }>
  menus?: Array<{
    title?: Record<string, string>
    price_amount?: number
    is_signature?: boolean
    type?: string
  }>
  menu_groups?: Array<{
    name?: Record<string, string>
  }>
  store_opening_hours?: Array<{
    day_of_week: string
    open_time?: string
    close_time?: string
    closed?: boolean
  }>
  payments?: Array<{
    type?: string
  }>
  google_extract?: {
    review_count?: number
    reviews?: Array<{
      rating_aria_label?: string
      review_text?: string
      review_date?: string
    }>
    popular_times?: {
      days?: Array<{
        day: string
        entries?: Array<{
          hour: number
          percent: number
        }>
      }>
    }
    is_closed?: boolean
    image_urls?: string[]
  }
}

export type PopularityRunOptions = {
  batchSize?: number
  dryRun?: boolean
  end?: number
  provider?: 'localai' | 'openai'
  start?: number
  storeDirNames?: string[]
  aiEnabled?: boolean
}

export type TabelogRatings = {
  total: number
  food: number
  service: number
  mood: number
  drink: number
  cost_performance: number
  weighted_avg: number
}

export type GoogleReviewStats = {
  count: number
  average_rating: number
  rating_distribution: Record<string, number>
  confidence: number
}

export type PopularTimesStats = {
  peak_hour: number
  peak_congestion: number
  average_congestion: number
  weekday_avg: number
  weekend_avg: number
  has_data: boolean
}

export type MenuDiversityStats = {
  menu_count: number
  menu_group_count: number
  signature_menu_count: number
  price_range: { min: number; max: number; avg: number }
  diversity_score: number
}

export type OtherFactors = {
  payment_methods: number
  operating_hours_consistency: number
  has_social_media: boolean
}

export type QuantitativeScores = {
  tabelog_ratings: TabelogRatings
  google_reviews: GoogleReviewStats
  popular_times: PopularTimesStats
  menu_diversity: MenuDiversityStats
  other_factors: OtherFactors
}

export type QualitativeAnalysis = {
  ai_enabled: boolean
  review_sentiment?: {
    positive_ratio: number
    negative_ratio: number
    key_themes: string[]
  }
  recency_score: number
  credibility: number
}

export type SegmentScore = {
  score: number
  rank?: number | null
  factors?: Record<string, unknown>
}

export type PopularityOutput = {
  store_ref: {
    store_dir_name: string
    tabelog_store_id: string | null
  }
  generated_at: string
  model_name: string
  quantitative_scores: QuantitativeScores
  quantitative_total: number
  qualitative_analysis: QualitativeAnalysis
  qualitative_total: number
  segment_scores: Record<string, SegmentScore>
  meta: {
    input_sources: Record<string, string>
    calculation_breakdown: Record<string, number>
    data_completeness: Record<string, unknown>
    confidence_score: number
    notes: string
  }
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

export interface TenantScoped {
  id?: string
  tenant_id: string
}

export type SupportedLocale = 'en' | 'ja' | 'ko'

export type LocalizedText = Partial<Record<SupportedLocale, string>>

export interface TenantDTO extends TenantScoped {
  name: string
  slug: string
}

export interface StoreDTO extends TenantScoped {
  id: string
  name: string
  address?: string
  category?: string
}

export interface ReviewDTO extends TenantScoped {
  id: string
  storeId: string
  authorName: string
  rating: number
  body: string
}

export interface PopularTimeDTO extends TenantScoped {
  id: string
  storeId: string
  dayOfWeek: number
  hour: number
  occupancyPercent: number
}

export interface MenuDTO extends TenantScoped {
  id: string
  storeId: string
  title: string
  description?: string
  price: number
  currency: string
}

export interface AppUserDTO extends TenantScoped {
  id: string
  email: string
  role: 'admin' | 'editor'
}

export interface UserPreferenceProfile extends TenantScoped {
  id: string
  favoriteStoreIds?: string[]
  favoriteCategories?: string[]
  favoriteKeywords?: string[]
  recentReviewTexts?: string[]
  locale?: SupportedLocale
}

export interface StoreCategoryClassification {
  categories: string[]
  confidence: number
  reason: string
}

export interface StoreLocationClassification {
  labels: string[]
  confidence: number
  neighborhood?: string
  reason: string
}

export interface StoreAttributeAnalysis {
  attributes: string[]
  ambienceTags: string[]
  visitOccasions: string[]
  confidence: number
  summary: string
}

// === Popularity AI Output Types ===

export interface TabelogRatings {
  total: number
  food: number
  service: number
  mood: number
  drink: number
  cost_performance: number
  weighted_avg: number
}

export interface GoogleReviewStats {
  count: number
  average_rating: number
  rating_distribution: Record<string, number>
  confidence: number
}

export interface PopularTimesStats {
  peak_hour: number
  peak_congestion: number
  average_congestion: number
  weekday_avg: number
  weekend_avg: number
  has_data: boolean
}

export interface MenuDiversityStats {
  menu_count: number
  menu_group_count: number
  signature_menu_count: number
  price_range: { min: number; max: number; avg: number }
  diversity_score: number
}

export interface OtherFactors {
  payment_methods: number
  operating_hours_consistency: number
  has_social_media: boolean
}

export interface QuantitativeScores {
  tabelog_ratings: TabelogRatings
  google_reviews: GoogleReviewStats
  popular_times: PopularTimesStats
  menu_diversity: MenuDiversityStats
  other_factors: OtherFactors
}

export interface QualitativeAnalysis {
  ai_enabled: boolean
  review_sentiment?: {
    positive_ratio: number
    negative_ratio: number
    key_themes: string[]
  }
  recency_score: number
  credibility: number
}

export interface SegmentScore {
  score: number
  rank?: number | null
  factors?: Record<string, unknown>
}

export interface PopularityOutput {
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

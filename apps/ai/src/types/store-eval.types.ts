export type StoreEvalRunOptions = {
  batchSize?: number
  bundleKey?: string
  dryRun?: boolean
  end?: number
  provider?: 'localai' | 'openai'
  start?: number
  storeDirNames?: string[]
}

export type ScoreEvidence = {
  google_review_quotes?: string[]
  menu_titles?: string[]
  popular_time_signals?: string[]
  ratings_used?: string[]
  seat_types?: string[]
  tabelog_review_quotes?: string[]
}

export type ScalarScore = {
  confidence_score: number
  evidence: ScoreEvidence
  reason: string
  score: number
}

export type FeatureTagEvalItem = {
  confidence_score: number
  evidence: ScoreEvidence
  negative_score: number
  reason: string
  score: number
  source: 'ai'
  type: string
  value: string
  weight: number
}

export type StoreEvalOutput = {
  core_scores: {
    drink_quality: ScalarScore
    opposite_sex_talk: ScalarScore
    quiet_drinking: ScalarScore
    small_talk: ScalarScore
    solo_drinking: ScalarScore
    value_for_money: ScalarScore
  }
  filter_tags: FeatureTagEvalItem[]
  gender_group_popularity: FeatureTagEvalItem[]
  generated_at: string
  input_snapshot: Record<string, unknown>
  model_name: string
  /**
   * 추천 매칭 계산용으로 정규화된 feature score map.
   * key: `${type}:${value}`
   * value: [0, 1] 범위의 정규화 점수 (대략 score/10)
   */
  match_vector?: Record<string, number>
  nationality_popularity: FeatureTagEvalItem[]
  overall_score?: number | null
  confidence_score?: number | null
  overall_confidence_score: number
  raw_ai_response: unknown
  review_stats: {
    analyzed_google_review_count: number
    analyzed_tabelog_review_count: number
    total_google_review_count: number
    total_tabelog_review_count: number
  }
  store_ref: {
    list_area_code?: string | null
    store_dir_name: string
    tabelog_store_id?: string | null
  }
  summary: {
    en: string
    ja: string
    ko: string
  }
  strong_features?: string[] | null
  weak_features?: string[] | null
  age_group_popularity: FeatureTagEvalItem[]
}

export type StoreEvalSummary = {
  dryRun: boolean
  failed: number
  outputRoot: string
  processed: number
  skipped: number
  stores: number
}

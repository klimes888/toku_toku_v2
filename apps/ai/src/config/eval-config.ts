export const STORE_EVAL_CONFIG = {
  parse_retry_attempts: 1,
  evidence_enabled: false,
  reason_max_chars: 80,
  quality: {
    conversational_confidence_cap: 0.35,
    demographic_confidence_cap: 0.4,
    demographics_min_total_review_chars: 450,
    demographics_min_total_valid_reviews: 6,
    full_eval_min_total_review_chars: 600,
    full_eval_min_total_valid_reviews: 8,
    hard_skip_min_non_review_signals: 2,
    hard_skip_min_total_review_chars: 180,
    hard_skip_min_total_valid_reviews: 3,
    nationality_min_google_review_chars: 400,
    nationality_min_google_valid_reviews: 8,
    partial_overall_confidence_cap: 0.6,
    review_text_min_chars: 20,
  },
  limits: {
    drink_menus_limit: 18,
    food_menus_limit: 10,
    google_reviews_limit: 12,
    menu_groups_limit: 12,
    nationality_google_reviews_limit: 30,
    party_menus_limit: 4,
    popular_time_peak_hours_limit: 8,
    ratings_limit: 10,
    tabelog_reviews_limit: 10,
    total_filter_tags_limit: 18,
  },
} as const

export type StoreEvalLimits = typeof STORE_EVAL_CONFIG.limits

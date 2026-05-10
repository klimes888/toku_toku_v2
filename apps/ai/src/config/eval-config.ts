export const STORE_EVAL_CONFIG = {
  parse_retry_attempts: 1,
  evidence_enabled: false,
  reason_max_chars: 50,
  limits: {
    drink_menus_limit: 15,
    food_menus_limit: 10,
    google_reviews_limit: 12,
    menu_groups_limit: 12,
    nationality_google_reviews_limit: 30,
    party_menus_limit: 4,
    popular_time_peak_hours_limit: 8,
    ratings_limit: 10,
    tabelog_reviews_limit: 10,
    total_filter_tags_limit: 16,
  },
} as const

export type StoreEvalLimits = typeof STORE_EVAL_CONFIG.limits

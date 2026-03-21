/**
 * Centralized category definitions for drinks, vibes, seating, and food
 *
 * These constants are used across:
 * - User embedding engine
 * - Store AI scoring
 * - Store seed data
 * - User preference scoring
 */

// ==================== Drink Categories ====================

/**
 * Extended drink categories including all supported types
 */

export const CATEGORY_DOMAINS = ['store', 'seat', 'vibe', 'food', 'drink']

export const DRINK_CATEGORIES = [
  'beer',
  'highball',
  'sake',
  'wine',
  'soju',
  'syochu',
  'shochu',
  'spirit',
  'cocktail',
  'whiskey',
  'champagne',
  'makgeolli',
  'tea',
  'coffee',
  'softDrink',
  'other',
] as const

export type DrinkCategory = (typeof DRINK_CATEGORIES)[number]

/**
 * Basic drink tags used in store data (subset of DRINK_CATEGORIES)
 * Imported from store_data.ts types
 */
export const STORE_DRINK_TAGS = [
  'beer',
  'sake',
  'shochu',
  'soju',
  'wine',
  'spirit',
  'highball',
] as const

export type StoreDrinkTag = (typeof STORE_DRINK_TAGS)[number]

// ==================== Vibe/Atmosphere Categories ====================

/**
 * Extended vibe categories for user preferences and store atmosphere
 */
export const VIBE_CATEGORIES = [
  'quiet',
  'lively',
  'date',
  'officeFriendly',
  'premium',
  'event',
  'soloFriendly',
  'casual',
  'romantic',
  'trendy',
  'traditional',
  'cozy',
  'spacious',
  'energetic',
  'relaxed',
  'retro',
  'other',
] as const

export type VibeCategory = (typeof VIBE_CATEGORIES)[number]

/**
 * Basic vibe tags used in store data (subset of VIBE_CATEGORIES)
 */
export const STORE_VIBE_TAGS = ['quiet', 'lively', 'cozy', 'retro', 'date'] as const

export type StoreVibeTag = (typeof STORE_VIBE_TAGS)[number]

// ==================== Seating Categories ====================

/**
 * Seating types for stores
 */
export const SEAT_CATEGORIES = [
  'counter',
  'table',
  'zashiki',
  'standing',
  'terrace',
  'private',
  'bar',
] as const

export type SeatCategory = (typeof SEAT_CATEGORIES)[number]

/**
 * Basic seat types used in store data (subset of SEAT_CATEGORIES)
 */
export const STORE_SEAT_TYPES = ['counter', 'table', 'zashiki', 'standing'] as const

export type StoreSeatType = (typeof STORE_SEAT_TYPES)[number]

// ==================== Experience Categories ====================

/**
 * Experience and amenity categories
 */
export const EXPERIENCE_CATEGORIES = [
  'accessibility',
  'comfortableTalk',
  'budgetFriendly',
  'premium',
  'smoking',
  'nonSmoking',
  'petFriendly',
  'childFriendly',
  'groupFriendly',
] as const

export type ExperienceCategory = (typeof EXPERIENCE_CATEGORIES)[number]

// ==================== Food Categories ====================

/**
 * Extended food categories for user preferences and menu items
 */
export const FOOD_CATEGORIES = [
  'sashimi',
  'grilled',
  'fried',
  'hotpot',
  'noodles',
  'rice',
  'seafood',
  'meat',
  'vegetables',
  'dessert',
  'appetizer',
  'soup',
  'salad',
  'cheese',
  'spicy',
  'yakitori',
  'nabe',
  'other',
] as const

export type FoodCategory = (typeof FOOD_CATEGORIES)[number]

/**
 * Basic food tags used in store data (subset of FOOD_CATEGORIES)
 */
export const STORE_FOOD_TAGS = ['yakitori', 'sashimi', 'nabe', 'fried'] as const

export type StoreFoodTag = (typeof STORE_FOOD_TAGS)[number]

// ==================== Helper Functions ====================

/**
 * Check if a value is a valid drink category
 */
export function isDrinkCategory(value: unknown): value is DrinkCategory {
  return typeof value === 'string' && DRINK_CATEGORIES.includes(value as DrinkCategory)
}

/**
 * Check if a value is a valid vibe category
 */
export function isVibeCategory(value: unknown): value is VibeCategory {
  return typeof value === 'string' && VIBE_CATEGORIES.includes(value as VibeCategory)
}

/**
 * Check if a value is a valid seat category
 */
export function isSeatCategory(value: unknown): value is SeatCategory {
  return typeof value === 'string' && SEAT_CATEGORIES.includes(value as SeatCategory)
}

/**
 * Check if a value is a valid food category
 */
export function isFoodCategory(value: unknown): value is FoodCategory {
  return typeof value === 'string' && FOOD_CATEGORIES.includes(value as FoodCategory)
}

// ==================== Category Mappings ====================

/**
 * Map drink categories to their normalized forms
 * Handles variations like 'syochu' -> 'shochu'
 */
export const DRINK_CATEGORY_ALIASES: Record<string, DrinkCategory> = {
  syochu: 'shochu',
  nihonshu: 'sake',
  'japanese sake': 'sake',
  whisky: 'whiskey',
  spirits: 'spirit',
  'soft drink': 'softDrink',
}

/**
 * Normalize a drink category string to standard form
 */
export function normalizeDrinkCategory(value: string) {
  const lower = value.toLowerCase().trim()

  // Check if it's a direct match
  if (isDrinkCategory(lower)) {
    return lower
  }

  // Check aliases
  if (lower in DRINK_CATEGORY_ALIASES) {
    return DRINK_CATEGORY_ALIASES[lower]
  }

  return null
}

/**
 * Get all categories as a single array for iteration
 */
export const ALL_PREFERENCE_CATEGORIES = {
  drinks: DRINK_CATEGORIES,
  vibes: VIBE_CATEGORIES,
  seats: SEAT_CATEGORIES,
  experiences: EXPERIENCE_CATEGORIES,
  foods: FOOD_CATEGORIES,
} as const

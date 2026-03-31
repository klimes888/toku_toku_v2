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

export interface Store {
  id: number
  tenant_id: string
  present_title: string
  slug: string
  name?: {
    en?: string
    ja?: string
    ko?: string
  } | string | null
  descript?: {
    en?: string
    ja?: string
    ko?: string
  } | string | null
  sub_descript?: {
    en?: string
    ja?: string
    ko?: string
  } | string | null
  notice?: {
    en?: string
    ja?: string
    ko?: string
  } | string | null
  address?: {
    en?: {
      street_address?: string
      address_locality?: string
      address_region?: string
      postal_code?: string
      address_country?: string
    }
    ja?: {
      street_address?: string
      address_locality?: string
      address_region?: string
      postal_code?: string
      address_country?: string
    }
    ko?: {
      street_address?: string
      address_locality?: string
      address_region?: string
      postal_code?: string
      address_country?: string
    }
  } | string | null
  lat: string
  lng: string
  price_avg?: string | null
  genres?: (number | Genre)[] | null
  avg_price?: number | null
  google_place_id?: string | null
  tabelog_store_id?: string | null
  thumbnail?: (number | Image)[] | null
  telephone?: string | null
  opened_date?: string | null
  rating_summaries?: RatingSummary[] | null
  rating?: number | null
  categories?: (number | Category)[] | null
  payments?: (number | Payment)[] | null
  store_opening_hours?: (number | StoreOpeningHour)[] | null
  store_special_hours?: (number | StoreSpecialHour)[] | null
  store_price_range?: (number | StorePriceRange)[] | null
  ratings?: (number | Rating)[] | null
  'menu-groups'?: (number | MenuGroup)[] | null
  menus?: (number | Menu)[] | null
  seats?: (number | Seat)[] | null
  'popular-times'?: (number | PopularTime)[] | null
  tags?: (number | Tag)[] | null
  updatedAt: string
  createdAt: string
}

export interface Tag {
  id: number
  present_title?: string | null
  title?: Record<string, any> | string | null
  slug?: string | null
  updatedAt?: string
  createdAt?: string
}

export interface RatingSummary {
  service_type: 'tabelog' | 'google'
  service_url: string
  notice?: Record<string, any> | null
  review_count?: number | null
  rating?: number | null
  id?: string | null
}

export interface Genre {
  id: number
  title?: Record<string, any> | string | null
  slug?: string | null
  descript?: Record<string, any> | string | null
  link?: string | null
  priority?: number | null
  updatedAt?: string
  createdAt?: string
}

export interface Image {
  id: number
  source?: string | null
  url?: string | null
  updatedAt?: string
  createdAt?: string
}

export interface Category {
  id: number
  name?: Record<string, any> | string | null
  slug?: string | null
  order?: number | null
  updatedAt?: string
  createdAt?: string
}

export interface Payment {
  id: number
  type?: string | null
  value?: string | null
  descript?: Record<string, any> | string | null
  updatedAt?: string
  createdAt?: string
}

export interface StoreOpeningHour {
  id: number
  day_of_week?: number | null
  open_time?: string | null
  close_time?: string | null
  last_order?: string | null
  closed?: boolean | null
  updatedAt?: string
  createdAt?: string
}

export interface StoreSpecialHour {
  id: number
  day_of_week?: number | null
  open_time?: string | null
  close_time?: string | null
  last_order?: string | null
  closed?: boolean | null
  updatedAt?: string
  createdAt?: string
}

export interface StorePriceRange {
  id: number
  price_level?: string | null
  min_price?: number | null
  max_price?: number | null
  vote?: number | null
  order?: number | null
  updatedAt?: string
  createdAt?: string
}

export interface Rating {
  id: number
  type?: string | null
  section?: string | null
  ratings?: Record<string, any> | null
  updatedAt?: string
  createdAt?: string
}

export interface MenuGroup {
  id: number
  name?: Record<string, any> | string | null
  updatedAt?: string
  createdAt?: string
}

export interface Menu {
  id: number
  name?: Record<string, any> | string | null
  updatedAt?: string
  createdAt?: string
}

export interface Seat {
  id: number
  name?: Record<string, any> | string | null
  updatedAt?: string
  createdAt?: string
}

export interface PopularTime {
  id: number
  updatedAt?: string
  createdAt?: string
}

export interface PaginatedResponse<T> {
  docs: T[]
  totalDocs: number
  limit: number
  totalPages: number
  page: number
  pagingCounter: number
  hasPrevPage: boolean
  hasNextPage: boolean
  prevPage: number | null
  nextPage: number | null
}

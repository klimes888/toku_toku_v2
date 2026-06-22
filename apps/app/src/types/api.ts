import type * as PayloadTypes from '@/payload-types'

export type Store = PayloadTypes.Store
export type Tag = PayloadTypes.Tag
export type RatingSummary = NonNullable<
  PayloadTypes.Store['rating_summaries']
>[number]
export type Genre = PayloadTypes.Genre
export type Image = PayloadTypes.Image
export type Category = PayloadTypes.Category
export type Payment = PayloadTypes.Payment
export type StoreOpeningHour = PayloadTypes.StoreOpeningHour
export type StoreSpecialHour = PayloadTypes.StoreSpecialHour
export type StorePriceRange = PayloadTypes.StorePriceRange
export type Rating = PayloadTypes.Rating
export type MenuGroup = PayloadTypes.MenuGroup
export type Menu = PayloadTypes.Menu
export type Seat = PayloadTypes.Seat
export type PopularTime = PayloadTypes.PopularTime
export type FeatureStore = PayloadTypes.FeatureStore
export type FeatureUser = PayloadTypes.FeatureUser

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

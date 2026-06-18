import type { Endpoint } from 'payload'

import {
  publicStoreByIdEndpoint,
  publicStoresListEndpoint,
} from './public'
import { publicStoreMenusEndpoint } from './menus'
import {
  publicStoreCreateReviewImageCompleteEndpoint,
  publicStoreCreateReviewEndpoint,
  publicStoreReviewsEndpoint,
  publicStoreToggleReviewLikeEndpoint,
} from './reviews'

export const storeEndpoints: Omit<Endpoint, 'root'>[] = [
  publicStoresListEndpoint,
  publicStoreByIdEndpoint,
  publicStoreMenusEndpoint,
  publicStoreReviewsEndpoint,
  publicStoreCreateReviewEndpoint,
  publicStoreCreateReviewImageCompleteEndpoint,
  publicStoreToggleReviewLikeEndpoint,
]

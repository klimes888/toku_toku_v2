import type { Endpoint } from 'payload'

import {
  publicStoreByIdEndpoint,
  publicStoresListEndpoint,
} from './public'
import { publicStoreMenusEndpoint } from './menus'
import {
  publicStoreCreateReviewImageCompleteEndpoint,
  publicStoreCreateReviewEndpoint,
  publicStoreDeleteReviewEndpoint,
  publicStoreReviewsEndpoint,
  publicStoreToggleReviewLikeEndpoint,
} from './reviews'
import { publicStoreViewEventsEndpoint } from './view-events'

export const storeEndpoints: Omit<Endpoint, 'root'>[] = [
  publicStoresListEndpoint,
  publicStoreByIdEndpoint,
  publicStoreMenusEndpoint,
  publicStoreReviewsEndpoint,
  publicStoreCreateReviewEndpoint,
  publicStoreCreateReviewImageCompleteEndpoint,
  publicStoreToggleReviewLikeEndpoint,
  publicStoreDeleteReviewEndpoint,
  publicStoreViewEventsEndpoint,
]

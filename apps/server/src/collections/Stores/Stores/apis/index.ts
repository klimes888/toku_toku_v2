import type { Endpoint } from 'payload'

import {
  publicStoreByIdEndpoint,
  publicStoresListEndpoint,
} from './public'
import { publicStoreMenusEndpoint } from './menus'

export const storeEndpoints: Omit<Endpoint, 'root'>[] = [
  publicStoresListEndpoint,
  publicStoreByIdEndpoint,
  publicStoreMenusEndpoint,
]

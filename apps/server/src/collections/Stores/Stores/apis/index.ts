import type { Endpoint } from 'payload'

import { publicStoreByIdEndpoint, publicStoresListEndpoint } from './public'

export const storeEndpoints: Omit<Endpoint, 'root'>[] = [
  publicStoresListEndpoint,
  publicStoreByIdEndpoint,
]


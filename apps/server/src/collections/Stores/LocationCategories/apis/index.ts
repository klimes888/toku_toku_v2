import type { Endpoint } from 'payload'

import { publicLocationCategoryTreeEndpoint } from './public'

export const locationCategoryEndpoints: Omit<Endpoint, 'root'>[] = [
  publicLocationCategoryTreeEndpoint,
]

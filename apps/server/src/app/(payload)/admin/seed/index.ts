import type { Payload, PayloadRequest } from 'payload'

import { seedCategories } from './categories'
import { seedLocationCategories } from './location-categories'
import { seedRankingSegments } from './ranking-segments'
import { seedStoreMenus } from './store-menus'
import { seedStoreSeats } from './store-seats'
import { seedStores } from './stores'
import { seedSeatCategories } from './store-seat-categories'
import { seedPopularTimes } from './popular-times'
import type { CrawlingSeedSource } from './source'
import { seedUsers } from './users'

export const seedData = async ({
  payload,
  req,
  source,
}: {
  payload: Payload
  req: PayloadRequest
  source?: CrawlingSeedSource
}) => {
  try {
    // const categories = await seedCategories({ payload, req })
    const locationCategories = await seedLocationCategories({ payload, req })
    const rankingSegments = await seedRankingSegments({ payload, req })
    const stores = await seedStores({ payload, req, source })
    const users = await seedUsers({ payload, req })
    const popularTimes = await seedPopularTimes({ payload, req, source })
    const storeSeats = await seedStoreSeats({ payload, req, source })
    const storeMenus = await seedStoreMenus({ payload, req, source })
    const seatCategories = await seedSeatCategories({ payload, req, source })

    return {
      success: true,
      // categories,
      locationCategories,
      rankingSegments,
      users,
      stores,
      popularTimes,
      storeSeats,
      storeMenus,
      seatCategories,
    }
  } catch (error) {
    payload.logger.error({ err: error, message: 'Seed data failed' })
    throw error
  }
}

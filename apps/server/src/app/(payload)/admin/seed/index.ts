import type { Payload, PayloadRequest } from 'payload'

import { seedCategories } from './categories'
import { seedLocationCategories } from './location-categories'
import { seedRankingSegments } from './ranking-segments'
import { seedStoreMenus } from './store-menus'
import { seedStoreSeats } from './store-seats'
import { seedStores } from './stores'
import { seedSeatCategories } from './store-seat-categories'
import { seedPopularTimes } from './popular-times'
import { seedUsers } from './users'

export const seedData = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  try {
    // const categories = await seedCategories({ payload, req })
    const locationCategories = await seedLocationCategories({ payload, req })
    const rankingSegments = await seedRankingSegments({ payload, req })
    const users = await seedUsers({ payload, req })
    const stores = await seedStores({ payload, req })
    const popularTimes = await seedPopularTimes({ payload, req })
    const storeSeats = await seedStoreSeats({ payload, req })
    const storeMenus = await seedStoreMenus({ payload, req })
    const seatCategories = await seedSeatCategories({ payload, req })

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

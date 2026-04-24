import type { Payload, PayloadRequest } from 'payload'

import { seedCategories } from './categories'
import { seedLocationCategories } from './location-categories'
import { seedStoreMenus } from './store-menus'

export const seedData = async ({ payload, req }: { payload: Payload; req: PayloadRequest }) => {
    try {
        const categories = await seedCategories({ payload, req })
        const locationCategories = await seedLocationCategories({ payload, req })
        const storeMenus = await seedStoreMenus({ payload, req })

        return {
            success: true,
            categories,
            locationCategories,
            storeMenus,
        }
    } catch (error) {
        payload.logger.error({ err: error, message: 'Seed data failed' })
        throw error
    }
}

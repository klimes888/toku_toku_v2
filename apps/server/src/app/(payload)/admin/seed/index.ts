import type { Payload, PayloadRequest } from 'payload'

import { seedCategories } from './categories'
import { seedLocationCategories } from './location-categories'

export const seedData = async ({ payload, req }: { payload: Payload; req: PayloadRequest }) => {
    try {
        const categories = await seedCategories({ payload, req })
        const locationCategories = await seedLocationCategories({ payload, req })

        return {
            success: true,
            categories,
            locationCategories,
        }
    } catch (error) {
        payload.logger.error({ err: error, message: 'Seed data failed' })
        throw error
    }
}

import type { Payload, PayloadRequest } from 'payload'

import { seedCategories } from './categories'

export const seedData = async ({ payload, req }: { payload: Payload; req: PayloadRequest }) => {
    try {
        const categories = await seedCategories({ payload, req })

        return {
            success: true,
            categories,
        }
    } catch (error) {
        payload.logger.error({ err: error, message: 'Seed data failed' })
        throw error
    }
}

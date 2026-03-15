import { StorePriceRange } from "@/payload-types"
import { CollectionAfterChangeHook } from "payload"

export function calculateAverage(
    ranges: StorePriceRange[],
): number | null {
    let totalVotes = 0
    let weightedSum = 0

    for (const range of ranges) {
        const { price_level, vote } = range

        if (!vote || vote <= 0) continue

        weightedSum += price_level * vote
        totalVotes += vote
    }

    if (totalVotes === 0) return null

    return Math.round(weightedSum / totalVotes)
}

export const calculateAverageHook: CollectionAfterChangeHook = async (args) => {
    const { req, data } = args

    const storeId = data?.id
    const ranges = await req.payload.find({
        collection: 'store_price_range',
        where: { store: { equals: storeId } }
    })

    const avg = calculateAverage(ranges.docs)

    await req.payload.update({
        collection: 'stores',
        id: storeId,
        data: { avg_price: avg }
    })
}
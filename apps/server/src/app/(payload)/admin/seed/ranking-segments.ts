import type { Payload, PayloadRequest } from 'payload'

import { RANKING_SEGMENT_ITEMS } from './data/ranking-segments'

const COLLECTION = 'ranking_segments'

export const seedRankingSegments = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}) => {
  const tenantId =
    req.user &&
    typeof req.user === 'object' &&
    'tenant_id' in req.user &&
    typeof req.user.tenant_id === 'string'
      ? req.user.tenant_id
      : 'system'

  const existing = await payload.find({
    collection: COLLECTION,
    depth: 0,
    limit: RANKING_SEGMENT_ITEMS.length || 1,
    overrideAccess: true,
    pagination: false,
    where: {
      name: {
        in: RANKING_SEGMENT_ITEMS.map((item) => item.name),
      },
    },
  })

  const existingByName = new Map(existing.docs.map((doc) => [String(doc.name), doc.id]))

  let created = 0
  let skipped = 0

  for (const item of RANKING_SEGMENT_ITEMS) {
    if (existingByName.has(item.name)) {
      skipped += 1
      continue
    }

    await payload.create({
      collection: COLLECTION,
      depth: 0,
      overrideAccess: true,
      req,
      data: {
        name: item.name,
        type: item.type,
        label: item.label,
        description: item.description,
        is_active: item.is_active,
        tenant_id: tenantId,
      },
    })

    created += 1
  }

  payload.logger.info({
    collection: COLLECTION,
    created,
    skipped,
    total: RANKING_SEGMENT_ITEMS.length,
  })

  return {
    collection: COLLECTION,
    created,
    skipped,
    total: RANKING_SEGMENT_ITEMS.length,
  }
}

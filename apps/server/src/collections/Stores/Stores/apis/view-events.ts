import type { Endpoint } from 'payload'

type StoreViewEventsBody = {
  content_interactions?: unknown
  dwell_seconds?: unknown
  flush_count?: unknown
  last_active_at?: unknown
  last_visibility_state?: unknown
  metadata?: unknown
  session_id?: unknown
  tab_interactions?: unknown
  visit_id?: unknown
  visit_started_at?: unknown
}

function parseStoreId(idRaw: string | undefined): number | null {
  if (!idRaw) return null
  const id = Number(idRaw)
  return Number.isFinite(id) ? id : null
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readJsonObject(
  value: unknown,
  fallback: Record<string, unknown>,
): Record<string, unknown> {
  return isRecord(value) ? value : fallback
}

async function getProfileIdForRequest(
  req: Parameters<Endpoint['handler']>[0],
): Promise<number | null> {
  if (req.user?.id == null) return null

  const profileResult = await req.payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    where: {
      user: {
        equals: req.user.id,
      },
    },
  })

  const profile = profileResult.docs?.[0]
  if (!profile || typeof profile !== 'object' || !('id' in profile)) return null
  const id = Number((profile as { id?: unknown }).id)
  return Number.isFinite(id) ? id : null
}

export const publicStoreViewEventsEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id/view-events',
  method: 'post',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    if (storeId == null) {
      return Response.json(
        { message: '유효한 매장 ID가 아닙니다.' },
        { status: 400 },
      )
    }

    const store = await req.payload
      .findByID({
        collection: 'stores',
        id: storeId,
        depth: 0,
        overrideAccess: true,
        req,
      })
      .catch(() => null)

    if (!store) {
      return Response.json(
        { message: '매장을 찾을 수 없습니다.' },
        { status: 404 },
      )
    }

    const body = ((typeof req.json === 'function'
      ? await req.json().catch(() => null)
      : null) ?? null) as StoreViewEventsBody | null

    const visitId = readText(body?.visit_id)
    const sessionId = readText(body?.session_id)
    const visitStartedAt = readText(body?.visit_started_at)
    const lastActiveAt = readText(body?.last_active_at)
    const dwellSeconds = Math.max(0, readNumber(body?.dwell_seconds) ?? 0)
    const flushCount = Math.max(0, readNumber(body?.flush_count) ?? 0)
    const visibilityState = readText(body?.last_visibility_state)

    if (!visitId || !sessionId || !visitStartedAt || !lastActiveAt) {
      return Response.json(
        { message: 'visit/session/시간 정보가 누락되었습니다.' },
        { status: 400 },
      )
    }

    const profileId = await getProfileIdForRequest(req)
    const tabInteractions = readJsonObject(body?.tab_interactions, {
      details: [],
      menu: [],
      review: [],
      photo: [],
      map: [],
    })
    const contentInteractions = readJsonObject(body?.content_interactions, {
      call_tap: [],
      external_link_open: [],
      review_write_open: [],
      store_open: [],
      review_like: [],
      review_open: [],
      menu_detail_view: [],
      menu_like: [],
      photo_open: [],
      map_open: [],
    })
    const metadata = readJsonObject(body?.metadata, {})

    const existing = await req.payload.find({
      collection: 'store_view_events',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        visit_id: {
          equals: visitId,
        },
      },
    })

    const existingDoc = existing.docs?.[0]
    if (existingDoc && typeof existingDoc === 'object') {
      const updated = await req.payload.update({
        collection: 'store_view_events',
        id: (existingDoc as { id: number | string }).id,
        depth: 0,
        overrideAccess: true,
        req,
        data: {
          ...(profileId != null ? { profile: profileId } : {}),
          session_id: sessionId,
          store: storeId,
          visit_started_at: visitStartedAt,
          last_active_at: lastActiveAt,
          dwell_seconds: dwellSeconds,
          flush_count: flushCount,
          last_visibility_state:
            visibilityState === 'visible' ||
            visibilityState === 'hidden' ||
            visibilityState === 'blurred'
              ? visibilityState
              : undefined,
          tab_interactions: tabInteractions,
          content_interactions: contentInteractions,
          metadata,
        },
      })

      return Response.json({ id: updated.id, visit_id: visitId, ok: true })
    }

    const created = await req.payload.create({
      collection: 'store_view_events',
      depth: 0,
      overrideAccess: true,
      draft: false,
      req,
      data: {
        ...(profileId != null ? { profile: profileId } : {}),
        visit_id: visitId,
        session_id: sessionId,
        store: storeId,
        visit_started_at: visitStartedAt,
        last_active_at: lastActiveAt,
        dwell_seconds: dwellSeconds,
        flush_count: flushCount,
        last_visibility_state:
          visibilityState === 'visible' ||
          visibilityState === 'hidden' ||
          visibilityState === 'blurred'
            ? visibilityState
            : undefined,
        tab_interactions: tabInteractions,
        content_interactions: contentInteractions,
        metadata,
      },
    } as any)

    return Response.json({ id: created.id, visit_id: visitId, ok: true })
  },
}

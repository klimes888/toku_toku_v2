import type { Endpoint } from 'payload'

function readInt(value: string | null, fallback: number): number {
  if (!value) return fallback
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function readString(value: string | null): string | null {
  const v = value?.trim()
  return v ? v : null
}

export const publicStoresListEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public',
  method: 'get',
  handler: async (req) => {
    const url = new URL(req.url)
    const page = readInt(url.searchParams.get('page'), 1)
    const limit = readInt(url.searchParams.get('limit'), 20)
    const sort = readString(url.searchParams.get('sort')) ?? '-createdAt'
    const search =
      readString(url.searchParams.get('search')) ??
      readString(url.searchParams.get('q'))

    const where = search
      ? {
          or: [
            { 'search_text.ko': { contains: search } },
            { 'search_text.ja': { contains: search } },
            { 'search_text.en': { contains: search } },
            { present_title: { contains: search } },
            { slug: { contains: search } },
          ],
        }
      : undefined

    const result = await req.payload.find({
      collection: 'stores',
      page,
      limit,
      sort,
      depth: 2,
      overrideAccess: true,
      req,
      where,
    })

    return Response.json(result, { status: 200 })
  },
}

export const publicStoreByIdEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id',
  method: 'get',
  handler: async (req) => {
    const id = req.routeParams?.id
    if (!id) {
      return Response.json({ message: 'Missing id' }, { status: 400 })
    }

    try {
      const doc = await req.payload.findByID({
        collection: 'stores',
        id,
        depth: 2,
        overrideAccess: true,
        req,
      })
      return Response.json(doc, { status: 200 })
    } catch (error) {
      // Payload throws for not-found as well; treat as 404 for public API.
      return Response.json(
        {
          message: error instanceof Error ? error.message : 'Not found',
        },
        { status: 404 },
      )
    }
  },
}


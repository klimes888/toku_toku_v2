import type { Endpoint } from 'payload'
import { rewritePublicImageUrls } from '@/lib/public-image-url'

function parseStoreId(idRaw: string | undefined): number | null {
  if (!idRaw) return null
  const id = Number(idRaw)
  return Number.isFinite(id) ? id : null
}

export const publicStoreMenusEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/:id/menus',
  method: 'get',
  handler: async (req) => {
    const storeId = parseStoreId(String(req.routeParams?.id))
    if (storeId === null) {
      return Response.json(
        { message: 'Missing or invalid id' },
        { status: 400 },
      )
    }

    try {
      await req.payload.findByID({
        collection: 'stores',
        id: storeId,
        depth: 0,
        overrideAccess: true,
        req,
      })

      const [menuGroupsResult, menusResult] = await Promise.all([
        req.payload.find({
          collection: 'menu-groups',
          depth: 2,
          limit: 100,
          overrideAccess: true,
          pagination: false,
          req,
          where: {
            store: {
              equals: storeId,
            },
          },
        }),
        req.payload.find({
          collection: 'menus',
          depth: 2,
          limit: 500,
          overrideAccess: true,
          pagination: false,
          req,
          where: {
            store: {
              equals: storeId,
            },
          },
        }),
      ])

      return Response.json(
        {
          'menu-groups': {
            docs: rewritePublicImageUrls(menuGroupsResult.docs),
            hasNextPage: false,
            totalDocs: menuGroupsResult.docs.length,
          },
          menus: {
            docs: rewritePublicImageUrls(menusResult.docs),
            hasNextPage: false,
            totalDocs: menusResult.docs.length,
          },
        },
        { status: 200 },
      )
    } catch (error) {
      return Response.json(
        {
          message: error instanceof Error ? error.message : 'Not found',
        },
        { status: 404 },
      )
    }
  },
}

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'
import { Menus } from '@/collections/Stores/Menus'
import { PopularTimes } from '@/collections/Stores/PopularTimes'
import { Reviews } from '@/collections/Stores/Reviews'
import { Stores } from '@/collections/Stores/Stores'
import { Tenants } from '@/collections/System/Tenants'
import { Users } from '@/collections/Collections/Users'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const SUPER_ADMIN_TENANT_ID = 'system'
const SUPER_ADMIN_USERNAME = 'super-admin'
const SUPER_ADMIN_PASSWORD = 'passwowrd'

export default buildConfig({
  admin: {
    user: Users.slug,
  },
  collections: [Tenants, Stores, Users, Reviews, PopularTimes, Menus],
  cors: [
    process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:8000',
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:4000',
  ],
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  }),
  graphQL: {},
  secret: process.env.PAYLOAD_SECRET!,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  onInit: async (payload) => {
    const existingTenant = await payload.find({
      collection: 'tenants',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        tenant_id: {
          equals: SUPER_ADMIN_TENANT_ID,
        },
      },
    })

    if (existingTenant.docs.length === 0) {
      await payload.create({
        collection: 'tenants',
        data: {
          tenant_id: SUPER_ADMIN_TENANT_ID,
          name: 'System Tenant',
          slug: SUPER_ADMIN_TENANT_ID,
        },
        overrideAccess: true,
      })
    }

    const existingSuperAdmin = await payload.find({
      collection: 'users',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        username: {
          equals: SUPER_ADMIN_USERNAME,
        },
      },
    })

    if (existingSuperAdmin.docs.length === 0) {
      await payload.create({
        collection: 'users',
        data: {
          tenant_id: SUPER_ADMIN_TENANT_ID,
          username: SUPER_ADMIN_USERNAME,
          password: SUPER_ADMIN_PASSWORD,
        },
        overrideAccess: true,
      })

      payload.logger.info(
        `Seeded initial super admin: username=${SUPER_ADMIN_USERNAME}, password=${SUPER_ADMIN_PASSWORD}`,
      )
    }
  },
})

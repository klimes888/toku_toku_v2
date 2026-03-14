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
  onInit: () => {

  }
})


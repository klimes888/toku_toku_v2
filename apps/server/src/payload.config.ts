import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'
import { Menus } from '@/collections/Menus'
import { PopularTimes } from '@/collections/PopularTimes'
import { Reviews } from '@/collections/Reviews'
import { Stores } from '@/collections/Stores'
import { Tenants } from '@/collections/Tenants'
import { Users } from '@/collections/Users'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
  },
  collections: [Tenants, Stores, Users, Reviews, PopularTimes, Menus],
  cors: [
    process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:3001',
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  ],
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  }),
  graphQL: {},
  secret: process.env.PAYLOAD_SECRET ?? 'change-me',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})


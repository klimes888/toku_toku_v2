import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { en } from 'payload/i18n/en'
import { ja } from 'payload/i18n/ja'
import { ko } from 'payload/i18n/ko'
import { buildConfig } from 'payload'
import { Images } from '@/collections/Assets'
import {
  Profiles,
  StaffProfiles,
  Users,
  StoreViewDailyEvents,
  FeatureUsers,
} from '@/collections/Collections'
import {
  RankingFactors,
  RankingSegments,
  StoreRankingFactors,
  StoreRankings,
} from '@/collections/Popularity'
import {
  MenuGroups,
  Menus,
  PopularTimes,
  Reviews,
  Stores,
  StorePriceRange,
  Genres,
  Payments,
  StoreOpeningHours,
  StoreSpecialHours,
  Seats,
  Categories,
  LocationCategories,
  Rating,
  FeatureStores,
  ReviewLikes,
  StoreLikes,
} from '@/collections/Stores'
import { FeatureTags } from './collections/System/FeatureTags'
import { AccessGrants } from './collections/System/AccessGrants'
import { Permissions } from './collections/System/Permissions'
import { Roles } from './collections/System/Roles'

import { Tenants } from '@/collections/System/Tenants'

import onInit from './collections/utils/onInit'
import { createTenantCollection } from './collections/shared'
import { s3Plugin } from './plugins/s3'
import { recalculateFeatureUsersTask } from './jobs'
import { ADMIN_GROUPS } from './collections/admin-groups'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const IS_DEV = process.env.NODE_ENV === 'development'

const Collections = [
  Permissions,
  Roles,
  Tenants,
  AccessGrants,
  Stores,
  Users,
  Reviews,
  RankingSegments,
  StoreRankings,
  RankingFactors,
  StoreRankingFactors,
  PopularTimes,
  Images,
  Profiles,
  StaffProfiles,
  MenuGroups,
  Menus,
  StorePriceRange,
  Genres,
  Payments,
  StoreOpeningHours,
  StoreSpecialHours,
  Seats,
  Categories,
  LocationCategories,
  Rating,
  FeatureTags,
  FeatureStores,
  ReviewLikes,
  StoreLikes,
  FeatureUsers,
  StoreViewDailyEvents,
]

export default buildConfig({
  admin: {
    user: Users.slug,
    components: {
      beforeDashboard: ['@/components/MainAdmin/Seed#default'],
    },
  },
  i18n: {
    fallbackLanguage: 'ko',
    supportedLanguages: {
      ko,
      ja,
      en,
    },
  },
  jobs: {
    tasks: [recalculateFeatureUsersTask],
    deleteJobOnComplete: false,
    access: {
      run: ({ req }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        const payload = req.payload
        payload.logger.info(
          `Running job with user: ${JSON.stringify(req.user)}`,
        )
        if (req.user) {
          return true
        } else return false
        // const authHeader = req.headers.get('authorization')
        // return authHeader === `Bearer ${process.env.PAYLOAD_CRON_SECRET}`
      },
    },
    autoRun: IS_DEV
      ? [
          {
            cron: '* * * * *',
            queue: 'feature-users',
            limit: 5,
          },
        ]
      : [
          // TODO(ops): In non-dev environments, run jobs via an external scheduler.
          // - EventBridge Scheduler -> ECS RunTask -> Payload CLI runner (e.g. `payload jobs:run --queue feature-users`)
          // - Infra code intentionally not implemented in phase-1.
        ],
    jobsCollectionOverrides: ({ defaultJobsCollection }) => {
      return {
        ...defaultJobsCollection,
        admin: {
          ...(defaultJobsCollection.admin ?? {}),
          hidden: false,
          group: ADMIN_GROUPS.INTELLIGENCE,
          defaultColumns: [
            'taskSlug',
            'queue',
            'processing',
            'hasError',
            'waitUntil',
            'completedAt',
            'updatedAt',
          ],
        },
      }
    },
  },
  collections: Collections.map((collection) => {
    // Add tenant access
    collection = createTenantCollection(collection)
    return collection
  }),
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
  plugins: [...s3Plugin],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  onInit: onInit,
})

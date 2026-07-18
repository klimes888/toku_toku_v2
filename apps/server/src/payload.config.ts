import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { postgresAdapter } from '@payloadcms/db-postgres'
import { en } from 'payload/i18n/en'
import { ja } from 'payload/i18n/ja'
import { ko } from 'payload/i18n/ko'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { Images } from '@/collections/Assets'
import {
  Profiles,
  StaffProfiles,
  Users,
  StoreViewEvents,
  StoreViewDailyStats,
  StoreViewTotals,
  FeatureUsers,
  FeatureSurveyDefinitions,
  FeatureSurveyQuestions,
  FeatureSurveyResponses,
  SignupVerificationTokens,
} from '@/collections/Collections'
import {
  RankingSegments,
  StoreRankings,
  PopularityAnalytics,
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
  StoreMbtiProfiles,
  ReviewLikes,
  StoreLikes,
  Tags,
} from '@/collections/Stores'
import { FeatureTags } from './collections/System/FeatureTags'
import { AccessGrants } from './collections/System/AccessGrants'
import { Permissions } from './collections/System/Permissions'
import { Roles } from './collections/System/Roles'
import { nodemailerAdapter } from '@payloadcms/email-nodemailer'
import { Tenants } from '@/collections/System/Tenants'

import onInit from './collections/utils/onInit'
import { createTenantCollection } from './collections/shared'
import { s3Plugin } from './plugins/s3'
import {
  aggregateStoreViewDailyStatsTask,
  calculatePopularityRankingsTask,
  recalculateFeatureUsersTask,
} from './jobs'
import { ADMIN_GROUPS } from './collections/admin-groups'
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import type { SharpDependency } from 'payload'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const sesClient = new SESv2Client({ region: process.env.AWS_REGION })

const IS_DEV = process.env.NODE_ENV === 'development'
const JOB_RUNNER_BEARER_TOKEN = process.env.PAYLOAD_CRON_SECRET?.trim() || ''

const smtpSetting = {
  host: process.env.SMTP_HOST!,
  port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587,
  auth: {
    user: process.env.SMTP_USER!,
    pass: process.env.SMTP_PASS!,
  },
}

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
  PopularityAnalytics,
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
  StoreMbtiProfiles,
  ReviewLikes,
  StoreLikes,
  FeatureUsers,
  FeatureSurveyDefinitions,
  FeatureSurveyQuestions,
  FeatureSurveyResponses,
  SignupVerificationTokens,
  StoreViewEvents,
  StoreViewDailyStats,
  StoreViewTotals,
  Tags,
]

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL ?? 'http://localhost:8000',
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
    tasks: [
      recalculateFeatureUsersTask,
      aggregateStoreViewDailyStatsTask,
      calculatePopularityRankingsTask,
    ],
    deleteJobOnComplete: false,
    access: {
      run: ({ req }): boolean => {
        const authHeader = req.headers.get('authorization')?.trim() || ''
        const expected = JOB_RUNNER_BEARER_TOKEN

        if (!expected) {
          req.payload.logger.warn({
            msg: '[jobs.access.run] denied because PAYLOAD_CRON_SECRET is not set',
          })
          return false
        }

        const allowed = authHeader === `Bearer ${expected}`

        if (!allowed) {
          req.payload.logger.warn({
            msg: '[jobs.access.run] denied because bearer token did not match',
            hasAuthorizationHeader: Boolean(authHeader),
          })
        }

        return allowed
      },
    },
    autoRun: IS_DEV
      ? [
          {
            cron: '* * * * *',
            queue: 'feature-users',
            limit: 5,
          },
          {
            cron: '* * * * *',
            queue: 'store-view-stats',
            limit: 2,
          },
          {
            cron: '* * * * *',
            queue: 'popularity-rankings',
            limit: 1,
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
  email: nodemailerAdapter({
    defaultFromAddress: process.env.FROM_EMAIL!,
    defaultFromName: 'TEST',
    // Nodemailer transportOptions
    transportOptions: {
      ...(process.env.SMTP_HOST && process.env.NODE_ENV === 'development'
        ? smtpSetting
        : { SES: { sesClient, SendEmailCommand } }),
    },
  }),
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  }),
  graphQL: {},
  sharp: sharp as unknown as SharpDependency,
  secret: process.env.PAYLOAD_SECRET!,
  plugins: [...s3Plugin],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  onInit: onInit,
})

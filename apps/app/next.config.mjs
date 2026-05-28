import path from 'node:path'
import { fileURLToPath } from 'node:url'
import createNextIntlPlugin from 'next-intl/plugin'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(dirname, '../..')
const isDev = process.env.NODE_ENV !== 'production'

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(isDev
    ? {
        // In dev, keep the TurboPack root scoped to the app to avoid watching the
        // entire monorepo (crawler outputs, large dirs) which can break HMR.
        turbopack: {
          root: dirname,
        },
      }
    : {
        output: 'standalone',
        outputFileTracingRoot: repoRoot,
        turbopack: {
          root: repoRoot,
        },
      }),
}

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

export default withNextIntl(nextConfig)

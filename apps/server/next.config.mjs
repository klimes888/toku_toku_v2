import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(dirname, '../..')
const isDev = process.env.NODE_ENV !== 'production'

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: '30mb',
    },
  },
  turbopack: {
    // In dev, keep the TurboPack root scoped to the server app to avoid watching
    // the entire monorepo which can degrade/break HMR.
    root: isDev ? dirname : repoRoot,
  },
  ...(isDev
    ? {}
    : {
        output: 'standalone',
        outputFileTracingRoot: repoRoot,
      }),
}

export default withPayload(nextConfig)

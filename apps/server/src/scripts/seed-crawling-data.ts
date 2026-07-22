import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLocalReq, getPayload } from 'payload'

import { seedData } from '../app/(payload)/admin/seed'
import { normalizeCrawlingSeedSource, type CrawlingSeedSource } from '../app/(payload)/admin/seed/source'

function loadEnvIfMissing(repoRoot: string) {
  if (process.env.PAYLOAD_SECRET) return

  const envPaths = [
    path.join(repoRoot, 'apps', 'server', '.env.development'),
    path.join(repoRoot, 'apps', 'server', '.env'),
    path.join(repoRoot, '.env.development'),
    path.join(repoRoot, '.env'),
  ]

  for (const envPath of envPaths) {
    try {
      const raw = fs.readFileSync(envPath, 'utf-8')
      for (const line of raw.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith('#')) continue

        const eq = trimmed.indexOf('=')
        if (eq === -1) continue

        const key = trimmed.slice(0, eq).trim()
        let value = trimmed.slice(eq + 1).trim()

        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1)
        }

        if (key && process.env[key] == null) {
          process.env[key] = value
        }
      }
    } catch {
      // ignore missing env file
    }

    if (process.env.PAYLOAD_SECRET) {
      return
    }
  }
}

function parseArgs(args: string[]): { source: CrawlingSeedSource } {
  let source: CrawlingSeedSource = 'latest'

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (!arg) {
      continue
    }

    if (arg === '--source') {
      source = normalizeCrawlingSeedSource(args[index + 1])
      index += 1
      continue
    }

    if (arg.startsWith('--source=')) {
      source = normalizeCrawlingSeedSource(arg.split('=')[1])
    }
  }

  return { source }
}

async function main() {
  const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const repoRoot = path.resolve(serverRoot, '..', '..')
  loadEnvIfMissing(repoRoot)

  const { source } = parseArgs(process.argv.slice(2))
  process.env.CRAWLING_SEED_SOURCE = source

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })
  const req = await createLocalReq(
    {
      user: {
        id: 0,
        tenant_id: 'system',
        global_roles: ['system_owner'],
        username: `seed-crawling-data:${source}`,
      } as never,
    },
    payload,
  )

  ;(req as typeof req & {
    context?: {
      crawlingSeedSource?: CrawlingSeedSource
    }
  }).context = {
    ...((req as typeof req & { context?: Record<string, unknown> }).context ?? {}),
    crawlingSeedSource: source,
  }

  const result = await seedData({
    payload,
    req,
    source,
  })

  console.log(
    `Crawling seed completed with source=${source}: ${JSON.stringify(result)}`,
  )
}

main().catch((error) => {
  console.error('[seed-crawling-data] failed', error)
  process.exit(1)
})

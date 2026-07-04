import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

type Id = number | string

type StoreViewEventDoc = {
  id?: Id
  is_used_calc?: boolean | null
}

type ScriptArgs = {
  batchSize: number
}

const DEFAULT_BATCH_SIZE = 200

function parseArgs(argv: string[]): ScriptArgs {
  const args: ScriptArgs = {
    batchSize: DEFAULT_BATCH_SIZE,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--batch-size') {
      const next = argv[i + 1]
      if (!next) throw new Error('Missing value for --batch-size')
      const parsed = Number(next)
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Invalid --batch-size value: ${next}`)
      }
      args.batchSize = Math.floor(parsed)
      i += 1
      continue
    }
    throw new Error(`Unknown arg: ${arg}`)
  }

  return args
}

async function loadEnvIfMissing(repoRoot: string) {
  if (process.env.PAYLOAD_SECRET) return

  const envPath = path.join(repoRoot, 'apps/server/.env.development')
  try {
    const raw = await readFile(envPath, 'utf-8')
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
    // ignore missing local env file
  }
}

async function main() {
  const { batchSize } = parseArgs(process.argv.slice(2))

  const filename = fileURLToPath(import.meta.url)
  const dirname = path.dirname(filename)
  const repoRoot = path.resolve(dirname, '../../../..')

  await loadEnvIfMissing(repoRoot)
  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'Missing PAYLOAD_SECRET. Ensure apps/server/.env.development is present or export PAYLOAD_SECRET before running.',
    )
  }

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })

  let page = 1
  let scanned = 0
  let updated = 0

  while (true) {
    const result = await payload.find({
      collection: 'store_view_events',
      depth: 0,
      limit: batchSize,
      overrideAccess: true,
      page,
      pagination: true,
      sort: 'id',
      where: {
        is_used_calc: {
          equals: true,
        },
      },
    })

    const docs = (result.docs ?? []) as StoreViewEventDoc[]
    if (docs.length === 0) break

    scanned += docs.length

    for (const doc of docs) {
      if (doc.id == null) continue

      await payload.update({
        collection: 'store_view_events',
        id: doc.id,
        data: {
          is_used_calc: false,
        },
        depth: 0,
        overrideAccess: true,
      })
      updated += 1
    }

    if (!result.hasNextPage) break
    page += 1
  }

  // eslint-disable-next-line no-console
  console.log(
    JSON.stringify(
      {
        scanned,
        updated,
        batchSize,
      },
      null,
      2,
    ),
  )
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error)
  process.exit(1)
})

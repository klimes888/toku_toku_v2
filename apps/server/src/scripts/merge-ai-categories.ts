import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import type { CategoryName } from '../app/(payload)/admin/seed/data/categories'

type CategoryTranslationOutput = {
  descript?: Partial<CategoryName> | null
  full_path?: string | null
  id?: string | number | null
  meta?: {
    generated_at?: string | null
    source?: string | null
  } | null
  parent?: string | number | null
  slug?: string | null
  title?: Partial<CategoryName> | null
}

type ExistingCategoryDoc = {
  id: number | string
  slug: string
  title?: CategoryName | null
  descript?: CategoryName | null
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  const content = await readFile(filePath, 'utf-8')
  return JSON.parse(content) as T
}

async function resolveLatestRunDir(rootDir: string) {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()
    const latest = datedDirs[datedDirs.length - 1]
    return latest ? path.join(rootDir, latest) : rootDir
  } catch {
    return rootDir
  }
}

function parseArgs(argv: string[]) {
  const args: { runId?: string } = {}

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--run-id') {
      const next = argv[i + 1]
      if (!next) throw new Error('Missing value for --run-id')
      args.runId = next
      i += 1
      continue
    }

    throw new Error(`Unknown arg: ${arg}`)
  }

  return args
}

function mergeLocalizedValue(existing: CategoryName | null | undefined, next: Partial<CategoryName> | null | undefined) {
  const result: CategoryName = {
    en: cleanText(existing?.en),
    ja: cleanText(existing?.ja),
    ko: cleanText(existing?.ko),
  }

  for (const key of ['en', 'ja', 'ko'] as const) {
    const value = cleanText(next?.[key])
    if (value) {
      result[key] = value
    }
  }

  return result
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
    // ignore
  }
}

async function main() {
  const { runId } = parseArgs(process.argv.slice(2))

  const filename = fileURLToPath(import.meta.url)
  const dirname = path.dirname(filename)
  const repoRoot = path.resolve(dirname, '../../../..')
  const categoriesRoot = path.join(repoRoot, 'apps/ai/outputs/tran_categories')

  await loadEnvIfMissing(repoRoot)
  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'Missing PAYLOAD_SECRET. Ensure apps/server/.env.development is present or export PAYLOAD_SECRET before running.',
    )
  }

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })

  const runDir = runId ? path.join(categoriesRoot, runId) : await resolveLatestRunDir(categoriesRoot)
  const entries = await readdir(runDir, { withFileTypes: true })
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ai.json'))
    .map((entry) => entry.name)
    .sort()

  if (files.length === 0) {
    throw new Error(`No category AI outputs found under ${runDir}`)
  }

  const slugs = files.map((file) => path.basename(file, '.ai.json'))
  const existing = await payload.find({
    collection: 'categories',
    depth: 0,
    limit: slugs.length || 1,
    overrideAccess: true,
    pagination: false,
    where: {
      slug: {
        in: slugs,
      },
    },
  })

  const existingBySlug = new Map<string, ExistingCategoryDoc>(
    existing.docs
      .map((doc) => ({
        descript: (doc as ExistingCategoryDoc).descript ?? null,
        id: doc.id,
        slug: cleanText((doc as ExistingCategoryDoc).slug),
        title: (doc as ExistingCategoryDoc).title ?? null,
      }))
      .filter((doc) => Boolean(doc.slug))
      .map((doc) => [doc.slug, doc]),
  )

  let processed = 0
  let skippedMissing = 0

  for (const fileName of files) {
    const slug = path.basename(fileName, '.ai.json')
    const filePath = path.join(runDir, fileName)
    const ai = await readJsonFile<CategoryTranslationOutput>(filePath)
    const existingDoc = existingBySlug.get(slug)

    if (!existingDoc) {
      skippedMissing += 1
      payload.logger.warn({
        filePath,
        message: 'Skipping category merge because category was not seeded',
        slug,
      })
      continue
    }

    const nextTitle = mergeLocalizedValue(existingDoc.title, ai.title)
    const nextDescript = mergeLocalizedValue(existingDoc.descript, ai.descript)

    await payload.update({
      collection: 'categories',
      id: existingDoc.id,
      data: {
        descript: nextDescript,
        title: nextTitle,
      },
      depth: 0,
      overrideAccess: true,
    })

    processed += 1
    // eslint-disable-next-line no-console
    console.log('[merge-ai-categories] category merged', { slug })
  }

  // eslint-disable-next-line no-console
  console.log('[merge-ai-categories] done', { processed, runDir, skippedMissing })
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[merge-ai-categories] failed', error)
  process.exit(1)
})

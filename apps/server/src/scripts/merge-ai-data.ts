import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'
import { loadMergedStoreSeedUnit } from '@/lib/importers/stores'

type StoreContentAi = {
  ai_rating?: { value?: number | null } | null
  address?: {
    en?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
    ja?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
    ko?: {
      address_country?: string | null
      address_locality?: string | null
      address_region?: string | null
      postal_code?: string | null
      street_address?: string | null
    } | null
  } | null
  descript?: { en?: string; ja?: string; ko?: string } | null
  is_izakaya?: boolean | null
  is_izakaya_confidence_score?: number | null
  is_izakaya_reason_en?: string | null
  name?: { en?: string; ja?: string; ko?: string } | null
  notice?: { en?: string; ja?: string; ko?: string } | null
  sub_descript?: { en?: string; ja?: string; ko?: string } | null
  summary?: { en?: string; ja?: string; ko?: string } | null
  tags?: Array<{ en?: string; ja?: string; ko?: string }> | null
  store_ref?: { tabelog_store_id?: string | null } | null
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function pickPresentTitle(tag: { en?: string; ja?: string; ko?: string }) {
  return cleanText(tag.ja) || cleanText(tag.ko) || cleanText(tag.en)
}

function buildTagSlug(tag: { en?: string; ja?: string; ko?: string }) {
  const base = cleanText(tag.ja) || cleanText(tag.ko) || cleanText(tag.en)
  const digest = createHash('sha1').update(base).digest('hex').slice(0, 16)
  return `ai-${digest}`
}

function mergeLocalizedValue(existing: any, next: any) {
  const result = { ...(existing ?? {}) }
  for (const key of ['en', 'ja', 'ko'] as const) {
    const value = cleanText(next?.[key])
    if (value) {
      result[key] = value
    }
  }
  return result
}

function mergeAddressValue(existing: any, next: any) {
  const result = {
    en: { ...(existing?.en ?? {}) },
    ja: { ...(existing?.ja ?? {}) },
    ko: { ...(existing?.ko ?? {}) },
  }

  for (const locale of ['en', 'ja', 'ko'] as const) {
    const source = next?.[locale]
    if (!source || typeof source !== 'object') continue

    for (const key of [
      'address_country',
      'address_locality',
      'address_region',
      'postal_code',
      'street_address',
    ] as const) {
      const value = cleanText(source[key])
      if (value) {
        result[locale][key] = value
      }
    }
  }

  return result
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  const content = await readFile(filePath, 'utf-8')
  return JSON.parse(content) as T
}

async function resolveLatestRunDir(rootDir: string) {
  const entries = await readdir(rootDir, { withFileTypes: true })
  const datedDirs = entries
    .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  const latest = datedDirs[datedDirs.length - 1]
  return latest ? path.join(rootDir, latest) : rootDir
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

async function upsertTag(payload: any, args: { title: { en: string; ja: string; ko: string } }) {
  const { title } = args
  const slug = buildTagSlug(title)
  const presentTitle = pickPresentTitle(title)
  if (!presentTitle) {
    return null
  }

  const existing = await payload.find({
    collection: 'tags',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      slug: { equals: slug },
    },
  })

  const doc = existing?.docs?.[0]
  if (doc?.id) {
    const nextTitle = mergeLocalizedValue(doc.title, title)
    await payload.update({
      collection: 'tags',
      id: doc.id,
      data: {
        present_title: presentTitle,
        slug,
        title: nextTitle,
      },
      depth: 0,
      overrideAccess: true,
    })
    return doc.id
  }

  const created = await payload.create({
    collection: 'tags',
    data: {
      present_title: presentTitle,
      slug,
      title: {
        en: cleanText(title.en),
        ja: cleanText(title.ja),
        ko: cleanText(title.ko),
      },
    },
    depth: 0,
    overrideAccess: true,
  })
  return created?.id ?? null
}

async function main() {
  const { runId } = parseArgs(process.argv.slice(2))

  const filename = fileURLToPath(import.meta.url)
  const dirname = path.dirname(filename)
  const repoRoot = path.resolve(dirname, '../../../..')
  const storeContentsRoot = path.join(repoRoot, 'apps/ai/outputs/store_contents')
  const runDir = runId ? path.join(storeContentsRoot, runId) : await resolveLatestRunDir(storeContentsRoot)

  // Payload config reads env at import-time; load `.env.development` before importing config.
  if (!process.env.PAYLOAD_SECRET) {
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
        if ((value.startsWith('\"') && value.endsWith('\"')) || (value.startsWith("'") && value.endsWith("'"))) {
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

  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'Missing PAYLOAD_SECRET. Ensure apps/server/.env.development is present or export PAYLOAD_SECRET before running.',
    )
  }

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })

  const stores = (await readdir(runDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  if (stores.length === 0) {
    throw new Error(`No store directories found under ${runDir}`)
  }

  let processed = 0
  let skippedIzakaya = 0

  for (const storeDirName of stores) {
    const filePath = path.join(runDir, storeDirName, 'store_content.ai.json')
    const ai = await readJsonFile<StoreContentAi>(filePath)
    const tabelogStoreId = cleanText(ai.store_ref?.tabelog_store_id)
    if (!tabelogStoreId) {
      throw new Error(`Missing store_ref.tabelog_store_id in ${filePath}`)
    }

    if (ai.is_izakaya === false) {
      skippedIzakaya += 1
      console.log('[merge-ai-data] store skipped (non-izakaya)', {
        storeDirName,
        tabelogStoreId,
      })
      continue
    }

    const found = await payload.find({
      collection: 'stores',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        tabelog_store_id: { equals: tabelogStoreId },
      },
    })

    let store = found?.docs?.[0]
    let storeId = store?.id ?? null
    if (!storeId) {
      const mergedUnit = await loadMergedStoreSeedUnit(storeDirName, {
        aiTranslationRoot: runDir,
      })

      const created = await payload.create({
        collection: 'stores',
        data: {
          address: mergedUnit.store.address,
          avg_price: mergedUnit.store.avgPrice,
          descript: mergedUnit.store.descript,
          google_place_id: mergedUnit.store.googlePlaceId,
          lat: mergedUnit.store.lat,
          lng: mergedUnit.store.lng,
          name: mergedUnit.store.name,
          notice: mergedUnit.store.notice,
          price_avg: mergedUnit.store.priceAvg,
          present_title:
            mergedUnit.store.name.ja ||
            mergedUnit.store.name.en ||
            mergedUnit.store.name.ko ||
            mergedUnit.store.slug,
          search_text: mergedUnit.store.searchText,
          search_token: mergedUnit.store.searchToken,
          slug: mergedUnit.store.slug,
          sns: mergedUnit.store.sns,
          sub_descript: mergedUnit.store.subDescript,
          summary: mergedUnit.store.summary,
          tabelog_store_id: mergedUnit.store.tabelogStoreId,
          telephone: mergedUnit.store.telephone,
          tenant_id: 'system',
          rating: mergedUnit.store.totalRating ?? 0,
          is_closed: mergedUnit.store.isClosed ?? false,
          opened_date: mergedUnit.store.openedDate,
        },
        depth: 0,
        overrideAccess: true,
      })

      store = created as typeof store
      storeId = created?.id ?? null
      if (!storeId) {
        throw new Error(
          `Failed to create store for tabelog_store_id=${tabelogStoreId} (from ${filePath}).`,
        )
      }
    }
    const tagIds: Array<number | string> = []
    for (const rawTag of ai.tags ?? []) {
      const id = await upsertTag(payload, {
        title: {
          en: cleanText(rawTag?.en),
          ja: cleanText(rawTag?.ja),
          ko: cleanText(rawTag?.ko),
        },
      })
      if (id != null) tagIds.push(id)
    }

    const nextData: Record<string, unknown> = {}

    if (ai.name && store?.name) nextData.name = mergeLocalizedValue(store.name, ai.name)
    if (ai.descript && store?.descript) nextData.descript = mergeLocalizedValue(store.descript, ai.descript)
    if (ai.sub_descript && store?.sub_descript) nextData.sub_descript = mergeLocalizedValue(store.sub_descript, ai.sub_descript)
    if (ai.summary && store?.summary) nextData.summary = mergeLocalizedValue(store.summary, ai.summary)
    if (ai.notice) nextData.notice = mergeLocalizedValue((store as any)?.notice, ai.notice)
    if (ai.address) nextData.address = mergeAddressValue((store as any)?.address, ai.address)

    const ratingValue = ai.ai_rating?.value
    if (typeof ratingValue === 'number' && Number.isFinite(ratingValue)) {
      nextData.rating = Math.max(0, Math.min(5, ratingValue))
    }

    if (tagIds.length > 0) {
      nextData.tags = tagIds
    }

    await payload.update({
      collection: 'stores',
      id: storeId,
      data: nextData,
      depth: 0,
      overrideAccess: true,
    })

    processed += 1
    // eslint-disable-next-line no-console
    console.log('[merge-ai-data] store updated', { storeDirName, tabelogStoreId })
  }

  // eslint-disable-next-line no-console
  console.log('[merge-ai-data] done', { processed, runDir, skippedIzakaya })

  process.exit(0)
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('[merge-ai-data] failed', error)
  process.exit(1)
})

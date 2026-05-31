import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

type FeatureStoreAi = {
  generated_at?: string
  model_name?: string
  overall_confidence_score?: number
  match_vector?: unknown
  input_snapshot?: unknown
  raw_ai_response?: unknown
  review_stats?: unknown
  summary?: { en?: string; ja?: string; ko?: string } | null
  store_ref?: { tabelog_store_id?: string | null } | null
}

type FeatureTagAiItem = {
  type?: string
  value?: string
  score?: number
  negative_score?: number
  confidence_score?: number
  weight?: number
  source?: string
  reason?: string
  evidence?: unknown
}

type FeatureTagsAi = {
  tags?: FeatureTagAiItem[]
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  const content = await readFile(filePath, 'utf-8')
  return JSON.parse(content) as T
}

async function fileExists(filePath: string) {
  try {
    await readFile(filePath, 'utf-8')
    return true
  } catch {
    return false
  }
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

  await loadEnvIfMissing(repoRoot)
  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'Missing PAYLOAD_SECRET. Ensure apps/server/.env.development is present or export PAYLOAD_SECRET before running.',
    )
  }

  const { default: config } = await import('../payload.config')
  const payload = await getPayload({ config })

  const storeEvalRoot = path.join(repoRoot, 'apps/ai/outputs/store_eval')
  const runDir = runId ? path.join(storeEvalRoot, runId) : await resolveLatestRunDir(storeEvalRoot)

  const storeDirs = (await readdir(runDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  if (storeDirs.length === 0) {
    throw new Error(`No store directories found under ${runDir}`)
  }

  let processed = 0
  let skippedMissing = 0

  for (const storeDirName of storeDirs) {
    const storeDir = path.join(runDir, storeDirName)
    const featureStorePath = path.join(storeDir, 'feature_store.ai.json')
    const featureTagsPath = path.join(storeDir, 'feature_tags.ai.json')

    const [hasFeatureStore, hasFeatureTags] = await Promise.all([
      fileExists(featureStorePath),
      fileExists(featureTagsPath),
    ])
    if (!hasFeatureStore || !hasFeatureTags) {
      skippedMissing += 1
      // eslint-disable-next-line no-console
      console.warn('[merge-ai-feature] store skipped (missing outputs)', {
        storeDirName,
        featureStore: hasFeatureStore,
        featureTags: hasFeatureTags,
      })
      continue
    }

    const featureStore = await readJsonFile<FeatureStoreAi>(featureStorePath)
    const featureTags = await readJsonFile<FeatureTagsAi>(featureTagsPath)

    const tabelogStoreId = cleanText(featureStore.store_ref?.tabelog_store_id)
    if (!tabelogStoreId) {
      throw new Error(`Missing store_ref.tabelog_store_id in ${featureStorePath}`)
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
    const store = found?.docs?.[0]
    if (!store?.id) {
      throw new Error(
        `Store not found for tabelog_store_id=${tabelogStoreId} (from ${featureStorePath}). Seed/import stores first.`,
      )
    }

    const tenantId = cleanText(store.tenant_id)
    if (!tenantId) {
      throw new Error(`Store ${store.id} is missing tenant_id (from ${featureStorePath})`)
    }

    // Upsert FeatureStores (unique by store)
    const existingFeatureStore = await payload.find({
      collection: 'feature_stores',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      where: {
        store: { equals: store.id },
      },
    })
    const featureStoreDoc = existingFeatureStore?.docs?.[0]

    const aiSummary = featureStore.summary ?? {}
    const featureScoreRows = (featureTags.tags ?? [])
      .map((tag) => ({
        type: cleanText(tag.type),
        value: cleanText(tag.value),
        score: clamp(tag.score, 0, 10, 0),
        popularity_score: 0,
        quality_score: 0,
        confidence_score: clamp(tag.confidence_score, 0, 1, 0),
        reason: cleanText(tag.reason),
        evidence: tag.evidence ?? {},
      }))
      .filter((row) => row.type && row.value)

    const overallScore =
      featureScoreRows.length > 0
        ? Math.max(...featureScoreRows.map((row) => row.score))
        : 0

    const featureStoreData = {
      tenant_id: tenantId,
      store: store.id,
      status: 'analyzed' as const,
      source: 'ai' as const,
      model_name: cleanText(featureStore.model_name),
      overall_score: overallScore,
      confidence_score: clamp(featureStore.overall_confidence_score, 0, 1, 0),
      summary: {
        en: cleanText(aiSummary.en),
        ja: cleanText(aiSummary.ja),
        ko: cleanText(aiSummary.ko),
      },
      recommendation_copy: {
        en: cleanText(aiSummary.en),
        ja: cleanText(aiSummary.ja),
        ko: cleanText(aiSummary.ko),
      },
      feature_scores: featureScoreRows,
      match_vector: featureStore.match_vector ?? {},
      input_snapshot: featureStore.input_snapshot ?? {},
      raw_ai_response: featureStore.raw_ai_response ?? {},
      analyzed_at: featureStore.generated_at ?? null,
      review_stats: featureStore.review_stats ?? {},
    }

    if (featureStoreDoc?.id) {
      await payload.update({
        collection: 'feature_stores',
        id: featureStoreDoc.id,
        data: featureStoreData,
        depth: 0,
        overrideAccess: true,
      })
    } else {
      await payload.create({
        collection: 'feature_stores',
        data: featureStoreData,
        depth: 0,
        overrideAccess: true,
      })
    }

    // Upsert FeatureTags (by target + type + value)
    for (const tag of featureTags.tags ?? []) {
      const type = cleanText(tag.type)
      const value = cleanText(tag.value)
      if (!type || !value) continue

      const where = {
        and: [
          { type: { equals: type } },
          { value: { equals: value } },
          { 'target.relationTo': { equals: 'stores' } },
          { 'target.value': { equals: store.id } },
        ],
      }

      const existing = await payload.find({
        collection: 'feature_tags',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        where,
      })
      const doc = existing?.docs?.[0]

      const data = {
        tenant_id: tenantId,
        type: type as any,
        value,
        score: clamp(tag.score, 0, 10, 0),
        negative_score: clamp(tag.negative_score, 0, 10, 0),
        confidence_score: clamp(tag.confidence_score, 0, 1, 0),
        weight: clamp(tag.weight, 0, 1, 1),
        source: cleanText(tag.source) || 'ai',
        reason: cleanText(tag.reason),
        target: { relationTo: 'stores' as const, value: store.id },
        evidence: tag.evidence ?? {},
      }

      if (doc?.id) {
        try {
          await payload.update({
            collection: 'feature_tags',
            id: doc.id,
            data,
            depth: 0,
            overrideAccess: true,
          })
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error('[merge-ai-feature] feature_tag update failed', {
            storeDirName,
            tabelogStoreId,
            type,
            value,
            error:
              error && typeof error === 'object'
                ? {
                    name: (error as any).name,
                    message: (error as any).message,
                    status: (error as any).status,
                    data: (error as any).data,
                  }
                : String(error),
          })
          throw error
        }
      } else {
        try {
          await payload.create({
            collection: 'feature_tags',
            data,
            depth: 0,
            overrideAccess: true,
          })
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error('[merge-ai-feature] feature_tag create failed', {
            storeDirName,
            tabelogStoreId,
            type,
            value,
            error:
              error && typeof error === 'object'
                ? {
                    name: (error as any).name,
                    message: (error as any).message,
                    status: (error as any).status,
                    data: (error as any).data,
                  }
                : String(error),
          })
          throw error
        }
      }
    }

    processed += 1
    // eslint-disable-next-line no-console
    console.log('[merge-ai-feature] store merged', { storeDirName, tabelogStoreId })
  }

  // eslint-disable-next-line no-console
  console.log('[merge-ai-feature] done', { processed, runDir, skippedMissing })
  process.exit(0)
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  const details =
    error && typeof error === 'object'
      ? {
          name: (error as any).name,
          message: (error as any).message,
          status: (error as any).status,
          data: (error as any).data,
          errors:
            (error as any).data?.errors ??
            (error as any).cause?.errors ??
            (error as any).cause ??
            null,
        }
      : { message: String(error) }

  console.error('[merge-ai-feature] failed', details)
  process.exit(1)
})

import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'
import type { PopularityOutput } from '@repo/types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const SERVER_ROOT = path.resolve(dirname, '../..')
const REPO_ROOT = path.resolve(SERVER_ROOT, '../..')

async function loadEnv() {
  const envPath = path.resolve(SERVER_ROOT, '.env.development')
  try {
    const content = await readFile(envPath, 'utf-8')
    const lines = content.split('\n')
    for (const line of lines) {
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
  } catch (error) {
    console.error('Failed to load .env.development:', error)
  }
}

type MergeResult = {
  created: number
  updated: number
  failed: number
  details: Array<{
    storeDirName: string
    status: 'created' | 'updated' | 'failed'
    storeId?: string
    error?: string
  }>
}

async function loadPopularityOutputs(
  outputRoot: string,
): Promise<PopularityOutput[]> {
  const stores = await readdir(outputRoot, { withFileTypes: true })
  const results: PopularityOutput[] = []

  for (const store of stores) {
    if (!store.isDirectory()) continue

    const jsonPath = path.join(outputRoot, store.name, 'popularity.ai.json')
    try {
      const content = await readFile(jsonPath, 'utf-8')
      const data = JSON.parse(content) as PopularityOutput
      results.push(data)
    } catch (error) {
      console.warn(`Failed to load ${store.name}:`, error)
    }
  }

  return results
}

async function findStoreByTabelogId(
  payload: any,
  tabelogId: string,
) {
  const stores = await payload.find({
    collection: 'stores',
    where: {
      tabelog_store_id: { equals: tabelogId },
    },
    limit: 1,
  })

  const store = stores.docs[0]
  return store ? { id: store.id as string, tenantId: (store as any).tenant_id } : undefined
}

async function mergePopularityAnalytics(
  payload: any,
  outputs: PopularityOutput[],
  tenantId: string,
): Promise<MergeResult> {
  const result: MergeResult = {
    created: 0,
    updated: 0,
    failed: 0,
    details: [],
  }

  const storeCache = new Map<string, { id: string; tenantId: string }>()

  for (const output of outputs) {
    const dirName = output.store_ref.store_dir_name
    const tabelogId = output.store_ref.tabelog_store_id
    const tabelogIdStr = tabelogId ? String(tabelogId) : null

    try {
      // Store 매칭
      let storeInfo = tabelogIdStr ? storeCache.get(tabelogIdStr) : undefined
      if (!storeInfo && tabelogIdStr) {
        const found = await findStoreByTabelogId(payload, tabelogIdStr)
        if (!found) {
          result.failed++
          result.details.push({
            storeDirName: dirName,
            status: 'failed',
            error: `Store not found by tabelog_store_id: ${tabelogIdStr}`,
          })
          console.warn(`[merge-ai-popularity] Store not found: ${dirName} (tabelog_id: ${tabelogIdStr})`)
          continue
        }
        storeInfo = found
        storeCache.set(tabelogIdStr, storeInfo)
      } else if (!tabelogIdStr) {
        result.failed++
        result.details.push({
          storeDirName: dirName,
          status: 'failed',
          error: 'No tabelog_store_id in output',
        })
        continue
      }

      if (!storeInfo) {
        result.failed++
        result.details.push({
          storeDirName: dirName,
          status: 'failed',
          error: 'Could not determine store info',
        })
        continue
      }

      const storeId = storeInfo.id
      const storeTenantId = storeInfo.tenantId

      // 기존 데이터 확인
      const existing = await payload.find({
        collection: 'popularity_analytics',
        where: {
          and: [
            { store: { equals: storeId } },
            { calculated_at: { equals: output.generated_at } },
          ],
        },
        limit: 1,
      })

      const analyticsData = {
        store: storeId,
        tenant_id: storeTenantId,
        quantitative_scores: output.quantitative_scores,
        quantitative_total: output.quantitative_total,
        qualitative_analysis: output.qualitative_analysis,
        qualitative_total: output.qualitative_total,
        segment_scores: output.segment_scores,
        meta: output.meta,
        calculated_at: output.generated_at,
        is_published: false,
        merged_at: new Date().toISOString(),
      }

      if (existing.docs.length > 0) {
        // Update
        await payload.update({
          collection: 'popularity_analytics',
          id: existing.docs[0].id,
          data: analyticsData,
        })
        result.updated++
        result.details.push({
          storeDirName: dirName,
          status: 'updated',
          storeId,
        })
      } else {
        // Create
        await payload.create({
          collection: 'popularity_analytics',
          data: analyticsData,
        })
        result.created++
        result.details.push({
          storeDirName: dirName,
          status: 'created',
          storeId,
        })
      }
    } catch (error) {
      result.failed++
      result.details.push({
        storeDirName: dirName,
        status: 'failed',
        error: String(error),
      })
      console.error(`[merge-ai-popularity] Error processing ${dirName}:`, error)
    }
  }

  return result
}

async function publishRankings(
  payload: any,
  tenantId?: string,
): Promise<{ published: number; failed: number }> {
  const result = { published: 0, failed: 0 }

  // is_published=false인 analytics 조회
  const analyticsWhere = { is_published: { equals: false } } as any
  if (tenantId) {
    analyticsWhere.tenant_id = { equals: tenantId }
  }
  const analytics = await payload.find({
    collection: 'popularity_analytics',
    where: tenantId ? { and: [{ is_published: { equals: false } }, { tenant_id: { equals: tenantId } }] } : { is_published: { equals: false } },
  })

  // 활성화된 세그먼트 조회
  const segments = await payload.find({
    collection: 'ranking_segments',
    where: tenantId
      ? { and: [{ is_active: { equals: true } }, { tenant_id: { equals: tenantId } }] }
      : { is_active: { equals: true } },
  })

  for (const doc of analytics.docs) {
    try {
      const storeId =
        typeof doc.store === 'string' ? doc.store : (doc.store as any).id
      const segmentScores = doc.segment_scores as Record<
        string,
        { score: number }
      >

      for (const segment of segments.docs) {
        const segmentKey = (segment as any).name
        const score = segmentScores[segmentKey]?.score

        if (!score) continue

        // Rank 계산
        const existingRankings = await payload.find({
          collection: 'store_rankings',
          where: {
            and: [
              { segment: { equals: (segment as any).id } },
              { calculated_at: { equals: doc.calculated_at } },
            ],
          },
        })

        const rank = existingRankings.docs.length + 1

        await payload.create({
          collection: 'store_rankings',
          data: {
            segment: (segment as any).id,
            store: storeId,
            score,
            rank,
            ai_score: score,
            user_score: 0,
            ai_weight: 1,
            user_weight: 0,
            lookback_days: 0,
            trend_ratio: 1,
            trend_direction: 'stable',
            trend_consecutive_growth_days: 0,
            trend_spike_detected: false,
            trend_recent_7d_avg: 0,
            trend_prev_7d_avg: 0,
            calculated_at: doc.calculated_at,
            meta: {
              source: 'popularity_analytics',
              analytics_id: doc.id,
            },
          },
        })

        result.published++
      }

      // is_published 업데이트
      await payload.update({
        collection: 'popularity_analytics',
        id: doc.id,
        data: { is_published: true },
      })
    } catch (error) {
      console.error(
        `Failed to publish rankings for analytics ${doc.id}:`,
        error,
      )
      result.failed++
    }
  }

  return result
}

async function findLatestOutputDirectory(): Promise<string> {
  const popularityOutputRoot = path.resolve(REPO_ROOT, 'apps/ai/outputs/popularity')
  const dirs = await readdir(popularityOutputRoot, { withFileTypes: true })
  const timestampDirs = dirs
    .filter((d) => d.isDirectory() && /^\d{8}_\d{6}$/.test(d.name))
    .sort((a, b) => b.name.localeCompare(a.name))

  if (timestampDirs.length === 0) {
    throw new Error(`No popularity output directories found in ${popularityOutputRoot}`)
  }

  return path.join(popularityOutputRoot, timestampDirs[0]!.name)
}

async function main() {
  await loadEnv()

  if (!process.env.PAYLOAD_SECRET) {
    throw new Error(
      'Missing PAYLOAD_SECRET. Ensure apps/server/.env.development is present or export PAYLOAD_SECRET before running.',
    )
  }

  const args = process.argv.slice(2)
  let outputRoot = args[0]
  const shouldPublishRankings = args[1] === '--publish-rankings' || args[0] === '--publish-rankings'
  const tenantIdArg = args.find((arg) => arg.startsWith('--tenant-id='))
  const tenantId = tenantIdArg ? (tenantIdArg.split('=')[1] ?? 'default') : 'default'

  if (!outputRoot) {
    console.log('[merge-ai-popularity] no output-root specified, finding latest...')
    outputRoot = await findLatestOutputDirectory()
    console.log(`[merge-ai-popularity] using latest: ${outputRoot}`)
  }

  console.log('[merge-ai-popularity] started', {
    outputRoot,
    publishRankings: shouldPublishRankings,
    tenantId,
  })

  try {
    const { default: config } = await import('../payload.config')
    const payload = await getPayload({ config })

    // Step 1: 파일 로드
    console.log('[merge-ai-popularity] loading outputs...')
    const outputs = await loadPopularityOutputs(outputRoot)
    console.log(`[merge-ai-popularity] loaded ${outputs.length} outputs`)

    if (outputs.length === 0) {
      console.log('[merge-ai-popularity] no outputs to merge')
      return
    }

    // Step 2: Analytics 저장
    console.log('[merge-ai-popularity] merging analytics...')
    const mergeResult = await mergePopularityAnalytics(
      payload,
      outputs,
      tenantId,
    )

    console.log('[merge-ai-popularity] merge completed', {
      created: mergeResult.created,
      updated: mergeResult.updated,
      failed: mergeResult.failed,
    })

    // Step 3: Rankings 발행 (선택)
    if (shouldPublishRankings) {
      console.log('[merge-ai-popularity] publishing rankings...')
      const publishResult = await publishRankings(payload, tenantId)

      console.log('[merge-ai-popularity] rankings published', {
        published: publishResult.published,
        failed: publishResult.failed,
      })
    }

    console.log('[merge-ai-popularity] finished successfully')
    process.exit(0)
  } catch (error) {
    console.error('[merge-ai-popularity] error:', error)
    process.exit(1)
  }
}

main()

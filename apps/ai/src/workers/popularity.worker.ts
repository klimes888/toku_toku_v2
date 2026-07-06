import type { LLMProvider } from '@repo/ai'

import ENV from '../config/env'
import { runPopularityPipeline } from '../pipelines/popularity.pipeline'
import type { PopularityRunOptions } from '../types/popularity.types'

export async function runPopularityWorker(options: PopularityRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const batchSize = options.batchSize ?? ENV.BATCH_SIZE
  const aiEnabled = options.aiEnabled ?? true

  console.log('[popularity] worker started', {
    batchSize,
    dryRun: options.dryRun === true,
    end: options.end ?? 0,
    start: options.start ?? 0,
    aiEnabled,
    provider,
  })

  const summary = await runPopularityPipeline({
    ...options,
    batchSize,
    aiEnabled,
    provider: provider as LLMProvider,
  })

  console.log('[popularity] worker finished', summary)

  return summary
}

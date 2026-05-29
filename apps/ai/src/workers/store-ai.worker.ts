import type { LLMProvider } from '@repo/ai'

import ENV from '../config/env'
import { runStoreAiPipeline } from '../pipelines/store-ai.pipeline'
import type { StoreAiRunOptions } from '../types/store-ai.types'

export async function runStoreAiWorker(options: StoreAiRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const batchSize = options.batchSize ?? ENV.BATCH_SIZE

  console.log('[store-ai] worker started', {
    batchSize,
    dryRun: options.dryRun === true,
    end: options.end ?? 0,
    model: (ENV as any).STORE_AI_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
    provider,
    start: options.start ?? 0,
  })

  const summary = await runStoreAiPipeline({
    ...options,
    batchSize,
    provider: provider as LLMProvider,
  })

  console.log('[store-ai] worker finished', summary)
  return summary
}


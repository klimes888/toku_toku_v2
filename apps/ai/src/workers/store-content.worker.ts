import type { LLMProvider } from '@repo/ai'

import { resolveStoreContentRange } from '../config/ai.config'
import ENV from '../config/env'
import { runStoreContentPipeline } from '../pipelines/store-content.pipeline'
import type { StoreContentRunOptions } from '../types/store-content.types'

export async function runStoreContentWorker(options: StoreContentRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const batchSize = options.batchSize ?? ENV.BATCH_SIZE
  const range = resolveStoreContentRange({
    end: options.end,
    start: options.start,
  })

  console.log('[store-content] worker started', {
    batchSize,
    dryRun: options.dryRun === true,
    end: range.end ?? 0,
    force: options.force === true,
    generationModel:
      ENV.STORE_CONTENT_GENERATE_MODEL ||
      (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
    provider,
    start: range.start,
    translationModel:
      ENV.STORE_CONTENT_TRANSLATE_MODEL ||
      (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
  })

  const summary = await runStoreContentPipeline({
    ...options,
    batchSize,
    provider: provider as LLMProvider,
  })

  console.log('[store-content] worker finished', summary)

  return summary
}

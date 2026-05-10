import type { LLMProvider } from '@repo/ai'

import ENV from '../config/env'
import { runStoreEvalPipeline } from '../pipelines/store-eval.pipeline'
import type { StoreEvalRunOptions } from '../types/store-eval.types'

export async function runEvalStoresWorker(options: StoreEvalRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const batchSize = options.batchSize ?? ENV.BATCH_SIZE

  console.log('[eval-stores] worker started', {
    batchSize,
    dryRun: options.dryRun === true,
    end: options.end ?? 0,
    force: false,
    model:
      provider === 'openai' ? ENV.STORE_EVAL_MODEL : ENV.TRANSLATE_MODEL,
    provider,
    start: options.start ?? 0,
  })

  const summary = await runStoreEvalPipeline({
    ...options,
    batchSize,
    provider: provider as LLMProvider,
  })

  console.log('[eval-stores] worker finished', summary)

  return summary
}

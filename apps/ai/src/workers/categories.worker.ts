import type { LLMProvider, TranslationRunOptions } from '@repo/ai'

import { runCategoriesPipeline } from '../pipelines/categories.pipeline'
import ENV from '../config/env'

export const runCategoriesWorker = async (options: TranslationRunOptions = {}) => {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const requestBatchSize =
    options.requestBatchSize ?? ENV.CATEGORY_TRANSLATION_REQUEST_BATCH_SIZE
  const batchSize =
    options.batchSize ?? Math.max(ENV.BATCH_SIZE, requestBatchSize)
  const concurrency = options.concurrency ?? 4

  console.log('[categories] worker started', {
    batchSize,
    concurrency,
    dryRun: options.dryRun === true,
    end: options.end,
    force: options.force === true,
    model: provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL,
    provider,
    requestBatchSize,
    start: options.start ?? 0,
  })

  const summary = await runCategoriesPipeline({
    ...options,
    batchSize,
    concurrency,
    provider: provider as LLMProvider,
    requestBatchSize,
  })

  console.log('[categories] worker finished', summary)

  return {
    job: 'categories',
    ...summary,
  }
}

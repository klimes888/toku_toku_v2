import { TranslationRunner, TranslationService } from '@repo/ai'
import type { LLMProvider, TranslationRunOptions } from '@repo/ai'

import { createLLMClient } from '../clients/create-llm-client'
import { PayloadDataClient } from '../clients/db.client'
import ENV from '../config/env'
import { createCategoriesTranslationJob } from '../jobs/categories.job'

export const runCategoriesWorker = async (options: TranslationRunOptions = {}) => {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const model = provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL
  const batchSize = options.batchSize ?? ENV.BATCH_SIZE
  const concurrency = options.concurrency ?? 10

  console.log('[categories] worker started', {
    batchSize,
    concurrency,
    dryRun: options.dryRun === true,
    end: options.end,
    force: options.force === true,
    localAiUrl: ENV.LOCALAI_URL,
    model,
    openAiBaseUrl: provider === 'openai' ? ENV.OPENAI_BASE_URL : undefined,
    provider,
    start: options.start ?? 0,
  })

  const aiClient = createLLMClient(provider as LLMProvider)
  const dataClient = new PayloadDataClient()
  const service = new TranslationService({
    client: aiClient,
    model,
  })
  const runner = new TranslationRunner({ service })
  const config = createCategoriesTranslationJob(dataClient)

  const summary = await runner.run({
    config,
    options: {
      batchSize,
      concurrency,
      dryRun: options.dryRun,
      end: options.end,
      force: options.force,
      start: options.start,
    },
  })

  console.log('[categories] worker finished', summary)

  return {
    job: config.jobName,
    ...summary,
  }
}

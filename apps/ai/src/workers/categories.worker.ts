import { LocalAIClient, TranslationRunner, TranslationService } from '@repo/ai'
import type { TranslationRunOptions } from '@repo/ai'

import { PayloadDataClient } from '../clients/db.client'
import ENV from '../config/env'
import { createCategoriesTranslationJob } from '../jobs/categories.job'

export const runCategoriesWorker = async (options: TranslationRunOptions = {}) => {
  console.log('[categories] worker started', {
    batchSize: options.batchSize ?? 100,
    concurrency: options.concurrency ?? 10,
    dryRun: options.dryRun === true,
    end: options.end,
    force: options.force === true,
    localAiUrl: ENV.LOCALAI_URL,
    model: ENV.TRANSLATE_MODEL,
    start: options.start ?? 0,
  })

  const aiClient = new LocalAIClient({
    baseUrl: ENV.LOCALAI_URL,
  })
  const dataClient = new PayloadDataClient()
  const service = new TranslationService({
    client: aiClient,
    model: ENV.TRANSLATE_MODEL,
  })
  const runner = new TranslationRunner({ service })
  const config = createCategoriesTranslationJob(dataClient)

  const summary = await runner.run({
    config,
    options: {
      batchSize: options.batchSize ?? 100,
      concurrency: options.concurrency ?? 10,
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

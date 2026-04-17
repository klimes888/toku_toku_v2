import { LocalAIClient, TranslationRunner, TranslationService } from '@repo/ai'

import { PayloadDataClient } from '../clients/db.client'
import ENV from '../config/env'
import { createCategoriesTranslationJob } from '../jobs/categories.job'

export const runCategoriesWorker = async () => {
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
      batchSize: ENV.BATCH_SIZE,
    },
  })

  return {
    job: config.jobName,
    ...summary,
  }
}

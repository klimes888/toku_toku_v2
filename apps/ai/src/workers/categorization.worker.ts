import type { LLMProvider } from '@repo/ai'

import ENV from '../config/env'
import { runCategorizationPipeline } from '../pipelines/categorization.pipeline'
import type { CategorizationRunOptions } from '../types/categorization.types'

export async function runCategorizationWorker(options: CategorizationRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER

  console.log('[categorization] worker started', {
    dryRun: options.dryRun === true,
    end: options.end,
    force: options.force === true,
    model:
      ENV.CATEGORIZE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
    provider,
    start: options.start ?? 0,
  })

  const summary = await runCategorizationPipeline({
    ...options,
    provider: provider as LLMProvider,
  })

  console.log('[categorization] worker finished', summary)

  return summary
}

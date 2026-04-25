import type { LLMProvider } from '@repo/ai'

import { resolveRange } from '../config/ai.config'
import ENV from '../config/env'
import { runCategorizationPipeline } from '../pipelines/categorization.pipeline'
import type { CategorizationRunOptions } from '../types/categorization.types'

export async function runCategorizationWorker(options: CategorizationRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const range = resolveRange({
    end: options.end,
    start: options.start,
  })

  console.log('[categorization] worker started', {
    dryRun: options.dryRun === true,
    end: range.end ?? 0,
    force: options.force === true,
    model:
      ENV.CATEGORIZE_MODEL || (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
    provider,
    start: range.start,
  })

  const summary = await runCategorizationPipeline({
    ...options,
    provider: provider as LLMProvider,
  })

  console.log('[categorization] worker finished', summary)

  return summary
}

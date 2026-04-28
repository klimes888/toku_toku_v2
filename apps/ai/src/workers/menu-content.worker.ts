import type { LLMProvider } from '@repo/ai'

import { resolveMenuContentRange } from '../config/ai.config'
import ENV from '../config/env'
import { runMenuContentPipeline } from '../pipelines/menu-content.pipeline'
import type { MenuContentRunOptions } from '../types/menu-content.types'

export async function runMenuContentWorker(options: MenuContentRunOptions = {}) {
  const provider = options.provider ?? ENV.AI_PROVIDER
  const range = resolveMenuContentRange({
    end: options.end,
    start: options.start,
  })

  console.log('[menu-content] worker started', {
    concurrency: options.concurrency ?? 6,
    dryRun: options.dryRun === true,
    end: range.end ?? 0,
    force: options.force === true,
    provider,
    rewriteModel:
      ENV.MENU_CONTENT_REWRITE_MODEL ||
      (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
    start: range.start,
    translationModel:
      ENV.MENU_CONTENT_TRANSLATE_MODEL ||
      (provider === 'openai' ? ENV.OPENAI_MODEL : ENV.TRANSLATE_MODEL),
  })

  const summary = await runMenuContentPipeline({
    ...options,
    provider: provider as LLMProvider,
  })

  console.log('[menu-content] worker finished', summary)

  return summary
}

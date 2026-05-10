import { runStoreEvalPostprocessPipeline } from '../pipelines/store-eval-postprocess.pipeline'
import type { StoreEvalRunOptions } from '../types/store-eval.types'

export async function runPostProcessEvalStoresWorker(
  options: StoreEvalRunOptions = {},
) {
  console.log('[post-process-eval-stores] worker started', {
    end: options.end ?? 0,
    start: options.start ?? 0,
    stores: options.storeDirNames ?? [],
  })

  const summary = await runStoreEvalPostprocessPipeline(options)

  console.log('[post-process-eval-stores] worker finished', summary)

  return summary
}

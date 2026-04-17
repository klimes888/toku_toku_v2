import { TranslationService } from './service'
import type {
  TranslationFetchArgs,
  TranslationJobConfig,
  TranslationJobContext,
  TranslationJobSummary,
  TranslationRunOptions,
  TranslationTaskResult,
} from './types'

function sliceItems<T>(items: T[], options: TranslationRunOptions): T[] {
  const start = Math.max(0, options.start ?? 0)
  const end = options.end

  if (end === undefined) {
    return items.slice(start)
  }

  return items.slice(start, Math.max(start, end))
}

export interface TranslationRunnerOptions {
  service: TranslationService
}

export class TranslationRunner {
  private readonly service: TranslationService

  constructor(options: TranslationRunnerOptions) {
    this.service = options.service
  }

  async run<TSource, TUpdate>(args: {
    config: TranslationJobConfig<TSource, TUpdate>
    options?: TranslationRunOptions
  }): Promise<TranslationJobSummary> {
    const options = args.options ?? {}
    const context: TranslationJobContext = { options }
    const fetchArgs: TranslationFetchArgs = {
      limit: options.batchSize,
      offset: 0,
    }

    const sourceItems = await args.config.fetchBatch(fetchArgs, context)
    const items = sliceItems(sourceItems, options)

    const summary: TranslationJobSummary = {
      failed: 0,
      processed: 0,
      skipped: 0,
      succeeded: 0,
    }

    for (const item of items) {
      summary.processed += 1

      if (args.config.shouldSkip?.(item, context)) {
        summary.skipped += 1
        continue
      }

      try {
        const tasks = args.config.buildTasks(item, context)

        if (tasks.length === 0) {
          summary.skipped += 1
          continue
        }

        const results: TranslationTaskResult[] = []

        for (const task of tasks) {
          results.push(await this.service.translateTask(task))
        }

        const update = args.config.mergeResults(item, results, context)

        if (!update) {
          summary.skipped += 1
          continue
        }

        if (!options.dryRun) {
          await args.config.persist(update, item, context)
        }

        summary.succeeded += 1
      } catch {
        summary.failed += 1
      }
    }

    return summary
  }
}

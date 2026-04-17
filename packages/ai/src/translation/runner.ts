import { TranslationService } from "./service";
import type {
  TranslationFetchArgs,
  TranslationJobConfig,
  TranslationJobContext,
  TranslationJobSummary,
  TranslationRunOptions,
  TranslationTaskResult,
} from "./types";

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  worker: (item: TInput) => Promise<TOutput>,
): Promise<TOutput[]> {
  if (items.length === 0) {
    return [];
  }

  const results = new Array<TOutput>(items.length);
  let nextIndex = 0;

  async function runOne() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await worker(items[currentIndex] as TInput);
    }
  }

  const size = Math.max(1, Math.min(concurrency, items.length));
  await Promise.all(Array.from({ length: size }, () => runOne()));

  return results;
}

function isInRequestedRange(
  index: number,
  options: TranslationRunOptions,
): boolean {
  const start = Math.max(0, options.start ?? 0);
  const end = options.end;

  if (index < start) {
    return false;
  }

  if (end !== undefined && index >= end) {
    return false;
  }

  return true;
}

function hasReachedEnd(index: number, options: TranslationRunOptions): boolean {
  return options.end !== undefined && index >= options.end;
}

export interface TranslationRunnerOptions {
  service: TranslationService;
}

export class TranslationRunner {
  private readonly service: TranslationService;

  constructor(options: TranslationRunnerOptions) {
    this.service = options.service;
  }

  private log(message: string, meta?: Record<string, unknown>) {
    if (meta) {
      console.log(`[translation] ${message}`, meta);
      return;
    }

    console.log(`[translation] ${message}`);
  }

  async run<TSource, TUpdate>(args: {
    config: TranslationJobConfig<TSource, TUpdate>;
    options?: TranslationRunOptions;
  }): Promise<TranslationJobSummary> {
    const options = args.options ?? {};
    const context: TranslationJobContext = { options };
    const batchSize = Math.max(1, options.batchSize ?? 100);
    const concurrency = Math.max(1, options.concurrency ?? 1);

    const summary: TranslationJobSummary = {
      failed: 0,
      processed: 0,
      skipped: 0,
      succeeded: 0,
    };

    this.log("job started", {
      batchSize,
      concurrency,
      dryRun: options.dryRun === true,
      end: options.end,
      force: options.force === true,
      job: args.config.jobName,
      start: options.start ?? 0,
    });

    let offset = 0;
    let done = false;

    while (!done) {
      const fetchArgs: TranslationFetchArgs = {
        limit: batchSize,
        offset,
      };
      this.log("fetching batch", {
        job: args.config.jobName,
        limit: fetchArgs.limit,
        offset: fetchArgs.offset,
      });
      const sourceItems = await args.config.fetchBatch(fetchArgs, context);

      if (sourceItems.length === 0) {
        this.log("no more source items", {
          job: args.config.jobName,
          offset,
        });
        break;
      }

      this.log("fetched batch", {
        fetched: sourceItems.length,
        job: args.config.jobName,
        offset,
      });

      const indexedItems = sourceItems
        .map((item, index) => ({
          absoluteIndex: offset + index,
          item,
        }))
        .filter(({ absoluteIndex }) =>
          isInRequestedRange(absoluteIndex, options),
        );

      const outcomes = await mapWithConcurrency(
        indexedItems,
        concurrency,
        async ({ item }) => {
          return this.processItem(args.config, item, context, options);
        },
      );

      for (const outcome of outcomes) {
        summary.processed += 1;
        summary.failed += outcome.failed;
        summary.skipped += outcome.skipped;
        summary.succeeded += outcome.succeeded;
      }

      offset += sourceItems.length;

      if (sourceItems.length < batchSize) {
        done = true;
      }

      if (hasReachedEnd(offset, options)) {
        done = true;
      }
    }

    this.log("job completed", {
      ...summary,
      job: args.config.jobName,
    });

    return summary;
  }

  private async processItem<TSource, TUpdate>(
    config: TranslationJobConfig<TSource, TUpdate>,
    item: TSource,
    context: TranslationJobContext,
    options: TranslationRunOptions,
  ): Promise<Pick<TranslationJobSummary, "failed" | "skipped" | "succeeded">> {
    const documentId = config.getDocumentId(item);
    const label = config.getLogLabel?.(item) ?? documentId;

    if (config.shouldSkip?.(item, context)) {
      this.log("item skipped", {
        documentId,
        item: label,
        job: config.jobName,
      });
      return {
        failed: 0,
        skipped: 1,
        succeeded: 0,
      };
    }

    try {
      const tasks = config.buildTasks(item, context);

      if (tasks.length === 0) {
        this.log("item has no translation tasks", {
          documentId,
          item: label,
          job: config.jobName,
        });
        return {
          failed: 0,
          skipped: 1,
          succeeded: 0,
        };
      }

      this.log("item started", {
        documentId,
        item: label,
        job: config.jobName,
        tasks: tasks.map((task) => task.field),
      });

      const results: TranslationTaskResult[] = [];

      for (const task of tasks) {
        this.log("task started", {
          documentId,
          field: task.field,
          item: label,
          job: config.jobName,
          taskId: task.taskId,
        });
        results.push(await this.service.translateTask(task));
        this.log("task completed", {
          documentId,
          field: task.field,
          item: label,
          job: config.jobName,
          taskId: task.taskId,
        });
      }

      const update = config.mergeResults(item, results, context);

      if (!update) {
        this.log("item merge returned no update", {
          documentId,
          item: label,
          job: config.jobName,
        });
        return {
          failed: 0,
          skipped: 1,
          succeeded: 0,
        };
      }

      if (!options.dryRun) {
        await config.persist(update, item, context);
      }

      this.log("item completed", {
        documentId,
        dryRun: options.dryRun === true,
        item: label,
        job: config.jobName,
      });

      return {
        failed: 0,
        skipped: 0,
        succeeded: 1,
      };
    } catch (error) {
      this.log("item failed", {
        documentId,
        error: error instanceof Error ? error.message : String(error),
        item: label,
        job: config.jobName,
      });
      return {
        failed: 1,
        skipped: 0,
        succeeded: 0,
      };
    }
  }
}

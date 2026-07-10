import type { LocalizedText, SupportedLocale } from '@repo/types'

export type TranslationJobName = string
export type LLMProvider = 'localai' | 'openai'

export type TranslationPromptProfile =
  | 'default'
  | 'taxonomy-label'
  | 'phonetic-label'
  | 'plain-description'
  | 'classic-humorous-menu'
  | 'factual-menu'
  | 'store-summary'
  | (string & {})

export type TranslationTaskKind =
  | 'label'
  | 'description'
  | 'summary'
  | 'address'
  | 'custom'

export interface TranslationTask {
  context?: string[]
  documentId: string
  field: string
  kind: TranslationTaskKind
  promptProfile: TranslationPromptProfile
  sourceLocale: SupportedLocale
  sourceText: string
  targetLocales: SupportedLocale[]
  taskId: string
}

export interface TranslationBatchTask {
  context?: string[]
  id: string
  kind: TranslationTaskKind
  promptProfile: TranslationPromptProfile
  sourceLocale: SupportedLocale
  sourceText: string
  targetLocales: SupportedLocale[]
}

export interface TranslationTaskResult {
  documentId: string
  field: string
  promptProfile: TranslationPromptProfile
  sourceLocale: SupportedLocale
  sourceText: string
  targetLocales: SupportedLocale[]
  taskId: string
  translations: LocalizedText
}

export interface TranslationBatchTaskResult {
  id: string
  sourceLocale: SupportedLocale
  sourceText: string
  targetLocales: SupportedLocale[]
  translations: LocalizedText
}

export interface TranslationRunOptions {
  batchSize?: number
  concurrency?: number
  dryRun?: boolean
  end?: number
  force?: boolean
  provider?: LLMProvider
  requestBatchSize?: number
  start?: number
}

export interface TranslationJobSummary {
  failed: number
  processed: number
  skipped: number
  succeeded: number
}

export interface TranslationJobContext {
  options: TranslationRunOptions
}

export interface TranslationFetchArgs {
  limit?: number
  offset?: number
}

export interface TranslationJobConfig<TSource, TUpdate> {
  buildTasks: (item: TSource, context: TranslationJobContext) => TranslationTask[]
  fetchBatch: (
    args: TranslationFetchArgs,
    context: TranslationJobContext,
  ) => Promise<TSource[]>
  getDocumentId: (item: TSource) => string
  getLogLabel?: (item: TSource) => string
  jobName: TranslationJobName
  mergeResults: (
    item: TSource,
    results: TranslationTaskResult[],
    context: TranslationJobContext,
  ) => TUpdate | null
  persist: (
    update: TUpdate,
    item: TSource,
    context: TranslationJobContext,
  ) => Promise<void>
  shouldSkip?: (item: TSource, context: TranslationJobContext) => boolean
}

import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import type {
  FeatureTagEvalItem,
  ScalarScore,
} from '../types/store-eval.types'

type EvalInput = Record<string, unknown>

type CoreEvalResult = {
  age_group_popularity: FeatureTagEvalItem[]
  core_scores: {
    drink_quality: ScalarScore
    opposite_sex_talk: ScalarScore
    quiet_drinking: ScalarScore
    small_talk: ScalarScore
    solo_drinking: ScalarScore
    value_for_money: ScalarScore
  }
  filter_tags: FeatureTagEvalItem[]
  gender_group_popularity: FeatureTagEvalItem[]
  overall_confidence_score: number
  raw: unknown
  raw_text: string
  summary: {
    en: string
    ja: string
    ko: string
  }
}

type NationalityEvalResult = {
  nationality_popularity: FeatureTagEvalItem[]
  raw: unknown
  raw_text: string
}

type EvalPassName = 'core' | 'nationality'

export class StoreEvalParseError extends Error {
  readonly passName: EvalPassName
  readonly rawResponses: string[]

  constructor(args: { cause: Error; passName: EvalPassName; rawResponses: string[] }) {
    super(args.cause.message)
    this.name = 'StoreEvalParseError'
    this.passName = args.passName
    this.rawResponses = args.rawResponses
  }
}

type StoreEvalServiceOptions = {
  evidenceEnabled?: boolean
  parseRetryAttempts?: number
  reasonMaxChars?: number
}

function clampScore(value: unknown, max: number) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0
  }

  if (value < 0) return 0
  if (value > max) return max
  return value
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function truncateText(value: string, maxChars: number) {
  if (maxChars <= 0) return ''
  return value.length <= maxChars ? value : value.slice(0, maxChars).trim()
}

function normalizeEvidence(value: unknown, enabled: boolean) {
  if (!enabled) {
    return {}
  }

  const source =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const normalizeArray = (entry: unknown) =>
    Array.isArray(entry)
      ? entry
          .map((item) => cleanText(item))
          .filter(Boolean)
          .slice(0, 4)
      : []

  return {
    google_review_quotes: normalizeArray(source.google_review_quotes),
    menu_titles: normalizeArray(source.menu_titles),
    popular_time_signals: normalizeArray(source.popular_time_signals),
    ratings_used: normalizeArray(source.ratings_used),
    seat_types: normalizeArray(source.seat_types),
    tabelog_review_quotes: normalizeArray(source.tabelog_review_quotes),
  }
}

function normalizeScalarScore(args: {
  evidenceEnabled: boolean
  reasonMaxChars: number
  value: unknown
}): ScalarScore {
  const { evidenceEnabled, reasonMaxChars, value } = args
  const source =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    confidence_score: clampScore(source.confidence_score, 1),
    evidence: normalizeEvidence(source.evidence, evidenceEnabled),
    reason: truncateText(cleanText(source.reason), reasonMaxChars),
    score: clampScore(source.score, 10),
  }
}

function normalizeFeatureTagEvalItem(args: {
  evidenceEnabled: boolean
  reasonMaxChars: number
  value: unknown
}): FeatureTagEvalItem | null {
  const { evidenceEnabled, reasonMaxChars, value } = args
  const source =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : null
  if (!source) return null

  const type = cleanText(source.type)
  const itemValue = cleanText(source.value)
  if (!type || !itemValue) return null

  return {
    confidence_score: clampScore(source.confidence_score, 1),
    evidence: normalizeEvidence(source.evidence, evidenceEnabled),
    negative_score: clampScore(source.negative_score, 10),
    reason: truncateText(cleanText(source.reason), reasonMaxChars),
    score: clampScore(source.score, 10),
    source: 'ai',
    type,
    value: itemValue,
    weight: clampScore(source.weight, 1),
  }
}

function normalizeFeatureTagEvalItems(args: {
  evidenceEnabled: boolean
  reasonMaxChars: number
  value: unknown
}) {
  const { evidenceEnabled, reasonMaxChars, value } = args
  if (!Array.isArray(value)) return []
  return value
    .map((item) =>
      normalizeFeatureTagEvalItem({
        evidenceEnabled,
        reasonMaxChars,
        value: item,
      }),
    )
    .filter((item): item is FeatureTagEvalItem => item != null)
}

function buildCorePrompt(input: EvalInput) {
  return [
    'You evaluate a Japanese drinking venue for casual recommendation and matching.',
    'Return JSON only.',
    'Focus on these targets only:',
    '1. drink_quality',
    '2. quiet_drinking',
    '3. small_talk',
    '4. solo_drinking',
    '5. opposite_sex_talk',
    '6. age_group_popularity',
    '7. value_for_money',
    'Also estimate gender_group_popularity and filter_tags.',
    'Use the compact input only. Do not infer from missing data.',
    'Do not use payments, images, detailed address, google_url, or generic unused metadata.',
    'Use low confidence when evidence is sparse, especially for age and gender.',
    'Keep every reason in simple English, keyword-like, max 50 characters.',
    'Write summary in a friendly, natural, easy-to-read tone.',
    'Do not force a speech style mechanically.',
    'Avoid awkward suffixes, exaggerated friendliness, or repeated phrasing.',
    'Keep summary short: 1 natural sentence per language.',
    'Return this strict JSON shape:',
    '{"summary":{"ja":string,"ko":string,"en":string},"overall_confidence_score":number,"core_scores":{"drink_quality":Score,"quiet_drinking":Score,"small_talk":Score,"solo_drinking":Score,"opposite_sex_talk":Score,"value_for_money":Score},"age_group_popularity":[TagItem],"gender_group_popularity":[TagItem],"filter_tags":[TagItem]}',
    'Score = {"score":0-10,"confidence_score":0-1,"reason":string,"evidence":{}}',
    'TagItem = {"type":string,"value":string,"score":0-10,"negative_score":0-10,"confidence_score":0-1,"weight":0-1,"reason":string,"evidence":{}}',
    'Always return evidence as an empty object {}.',
    'Allowed age_group values: early_20s, mid_20s, late_20s, early_30s, mid_30s, late_30s, early_40s, mid_40s, late_40s, 50s_plus.',
    'Allowed gender_group values: women, men, mixed.',
    'Allowed purpose values for direct output tags: drink_alone, just_talk, opposite_sex_talk.',
    'Allowed mood values for direct output tags: quiet, lively, cozy, romantic, local, casual, premium, retro, hidden.',
    'Allowed budget values: low_price, reasonable_price.',
    'Allowed filter tag types only: drink, purpose, store_type, mood, budget, gender_group, companions, food.',
    `Input JSON: ${JSON.stringify(input)}`,
  ].join('\n')
}

function buildNationalityPrompt(input: EvalInput) {
  return [
    'You estimate which national groups are most likely to favor or visibly appear in a Japanese drinking venue.',
    'Return JSON only.',
    'Use only the provided Google review evidence and compact venue context.',
    'Do not overclaim. If evidence is weak, return low confidence and fewer tags.',
    'Keep every reason in simple English, keyword-like, max 50 characters.',
    'Return this strict JSON shape:',
    '{"nationality_popularity":[TagItem]}',
    'TagItem = {"type":"nationality","value":string,"score":0-10,"negative_score":0-10,"confidence_score":0-1,"weight":0-1,"reason":string,"evidence":{}}',
    'Always return evidence as an empty object {}.',
    'Allowed nationality values: japanese, korean, chinese, taiwanese, southeast_asian, westerner.',
    `Input JSON: ${JSON.stringify(input)}`,
  ].join('\n')
}

export class StoreEvalService {
  private readonly parseRetryAttempts: number
  private readonly evidenceEnabled: boolean
  private readonly reasonMaxChars: number

  constructor(
    private readonly client: LLMClient,
    private readonly model: string,
    options: StoreEvalServiceOptions = {},
  ) {
    this.parseRetryAttempts = options.parseRetryAttempts ?? 1
    this.evidenceEnabled = options.evidenceEnabled ?? false
    this.reasonMaxChars = options.reasonMaxChars ?? 50
  }

  private async requestJsonWithRetry(args: {
    messages: Array<{ content: string; role: 'system' | 'user' | 'assistant' }>
    passName: EvalPassName
  }) {
    const rawResponses: string[] = []

    const maxAttempts = Math.max(1, this.parseRetryAttempts + 1)

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const response = await this.client.createChatCompletion({
        messages: args.messages,
        model: this.model,
      })
      rawResponses.push(response)

      try {
        const parsed = parseJsonObject<Record<string, unknown>>(response)
        return {
          parsed,
          rawResponses,
          rawText: response,
        }
      } catch (error) {
        const cause =
          error instanceof Error ? error : new Error(String(error))

        if (attempt >= maxAttempts - 1) {
          throw new StoreEvalParseError({
            cause,
            passName: args.passName,
            rawResponses,
          })
        }
      }
    }

    throw new Error(`Unreachable ${args.passName} parse state`)
  }

  async evaluateCore(input: EvalInput): Promise<CoreEvalResult> {
    const { parsed, rawText } = await this.requestJsonWithRetry({
      messages: [
        {
          content:
            'You are a precise venue evaluation model. Output JSON only.',
          role: 'system',
        },
        {
          content: buildCorePrompt(input),
          role: 'user',
        },
      ],
      passName: 'core',
    })
    const summary =
      parsed.summary && typeof parsed.summary === 'object'
        ? (parsed.summary as Record<string, unknown>)
        : {}

    return {
      age_group_popularity: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        reasonMaxChars: this.reasonMaxChars,
        value: parsed.age_group_popularity,
      }),
      core_scores: {
        drink_quality: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          reasonMaxChars: this.reasonMaxChars,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.drink_quality,
        }),
        opposite_sex_talk: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          reasonMaxChars: this.reasonMaxChars,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.opposite_sex_talk,
        }),
        quiet_drinking: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          reasonMaxChars: this.reasonMaxChars,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.quiet_drinking,
        }),
        small_talk: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          reasonMaxChars: this.reasonMaxChars,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.small_talk,
        }),
        solo_drinking: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          reasonMaxChars: this.reasonMaxChars,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.solo_drinking,
        }),
        value_for_money: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          reasonMaxChars: this.reasonMaxChars,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.value_for_money,
        }),
      },
      filter_tags: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        reasonMaxChars: this.reasonMaxChars,
        value: parsed.filter_tags,
      }),
      gender_group_popularity: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        reasonMaxChars: this.reasonMaxChars,
        value: parsed.gender_group_popularity,
      }),
      overall_confidence_score: clampScore(
        parsed.overall_confidence_score,
        1,
      ),
      raw: parsed,
      raw_text: rawText,
      summary: {
        en: truncateText(cleanText(summary.en), 120),
        ja: truncateText(cleanText(summary.ja), 120),
        ko: truncateText(cleanText(summary.ko), 120),
      },
    }
  }

  async evaluateNationality(
    input: EvalInput,
  ): Promise<NationalityEvalResult> {
    const { parsed, rawText } = await this.requestJsonWithRetry({
      messages: [
        {
          content:
            'You are a precise venue nationality-signal evaluator. Output JSON only.',
          role: 'system',
        },
        {
          content: buildNationalityPrompt(input),
          role: 'user',
        },
      ],
      passName: 'nationality',
    })

    return {
      nationality_popularity: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        reasonMaxChars: this.reasonMaxChars,
        value: parsed.nationality_popularity,
      }),
      raw: parsed,
      raw_text: rawText,
    }
  }
}

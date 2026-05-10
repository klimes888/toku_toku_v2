import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import type {
  FeatureTagEvalItem,
  ScalarScore,
  StoreEvalOutput,
} from '../types/store-eval.types'

type EvalInput = Record<string, unknown>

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

function normalizeEvidence(value: unknown) {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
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

function normalizeScalarScore(value: unknown): ScalarScore {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    confidence_score: clampScore(source.confidence_score, 1),
    evidence: normalizeEvidence(source.evidence),
    reason: cleanText(source.reason),
    score: clampScore(source.score, 10),
  }
}

function normalizeFeatureTagEvalItem(value: unknown): FeatureTagEvalItem | null {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  if (!source) return null

  const type = cleanText(source.type)
  const itemValue = cleanText(source.value)
  if (!type || !itemValue) return null

  return {
    confidence_score: clampScore(source.confidence_score, 1),
    evidence: normalizeEvidence(source.evidence),
    negative_score: clampScore(source.negative_score, 10),
    reason: cleanText(source.reason),
    score: clampScore(source.score, 10),
    source: 'ai',
    type,
    value: itemValue,
    weight: clampScore(source.weight, 1),
  }
}

function normalizeFeatureTagEvalItems(value: unknown) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => normalizeFeatureTagEvalItem(item))
    .filter((item): item is FeatureTagEvalItem => item != null)
}

function buildPrompt(input: EvalInput) {
  return [
    'You evaluate a Japanese drinking venue for recommendation and matching.',
    'Return JSON only.',
    'Focus heavily on these seven targets:',
    '1. drink_quality',
    '2. quiet_drinking',
    '3. small_talk',
    '4. solo_drinking',
    '5. opposite_sex_talk',
    '6. age_group_popularity',
    '7. value_for_money',
    'Also estimate nationality_popularity and gender_group_popularity.',
    'Do not use payments, images, detailed address, google_url, or generic store metadata as evidence unless directly necessary.',
    'Use low confidence when evidence is sparse, especially for age, nationality, and gender.',
    'Return this strict JSON shape:',
    '{"summary":{"ja":string,"ko":string,"en":string},"overall_confidence_score":number,"core_scores":{"drink_quality":Score,"quiet_drinking":Score,"small_talk":Score,"solo_drinking":Score,"opposite_sex_talk":Score,"value_for_money":Score},"age_group_popularity":[TagItem],"nationality_popularity":[TagItem],"gender_group_popularity":[TagItem],"filter_tags":[TagItem]}',
    'Score = {"score":0-10,"confidence_score":0-1,"reason":string,"evidence":{"menu_titles":string[],"tabelog_review_quotes":string[],"google_review_quotes":string[],"ratings_used":string[],"seat_types":string[],"popular_time_signals":string[]}}',
    'TagItem = {"type":string,"value":string,"score":0-10,"negative_score":0-10,"confidence_score":0-1,"weight":0-1,"reason":string,"evidence":{...}}',
    'Allowed age_group values: early_20s, mid_20s, late_20s, early_30s, mid_30s, late_30s, early_40s, mid_40s, late_40s, 50s_plus.',
    'Allowed nationality values: japanese, korean, chinese, taiwanese, southeast_asian, westerner.',
    'Allowed gender_group values: women, men, mixed.',
    'Allowed purpose values for core recommendation tags: drink_alone, just_talk, opposite_sex_talk.',
    'Allowed mood values for this task: quiet, lively, cozy, romantic, local, casual, premium, retro, hidden.',
    'Allowed budget values: low_price, reasonable_price.',
    'Allowed filter tag types only: drink, purpose, store_type, mood, budget, nationality, gender_group, companions, food.',
    `Input JSON: ${JSON.stringify(input)}`,
  ].join('\n')
}

export class StoreEvalService {
  constructor(
    private readonly client: LLMClient,
    private readonly model: string,
  ) {}

  async evaluate(input: EvalInput): Promise<StoreEvalOutput> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise venue evaluation model. Output JSON only.',
          role: 'system',
        },
        {
          content: buildPrompt(input),
          role: 'user',
        },
      ],
      model: this.model,
      temperature: 0.2,
    })

    const parsed = parseJsonObject<Record<string, unknown>>(response)
    const summary = parsed.summary && typeof parsed.summary === 'object'
      ? (parsed.summary as Record<string, unknown>)
      : {}

    return {
      age_group_popularity: normalizeFeatureTagEvalItems(parsed.age_group_popularity),
      core_scores: {
        drink_quality: normalizeScalarScore(
          (parsed.core_scores as Record<string, unknown> | undefined)?.drink_quality,
        ),
        opposite_sex_talk: normalizeScalarScore(
          (parsed.core_scores as Record<string, unknown> | undefined)?.opposite_sex_talk,
        ),
        quiet_drinking: normalizeScalarScore(
          (parsed.core_scores as Record<string, unknown> | undefined)?.quiet_drinking,
        ),
        small_talk: normalizeScalarScore(
          (parsed.core_scores as Record<string, unknown> | undefined)?.small_talk,
        ),
        solo_drinking: normalizeScalarScore(
          (parsed.core_scores as Record<string, unknown> | undefined)?.solo_drinking,
        ),
        value_for_money: normalizeScalarScore(
          (parsed.core_scores as Record<string, unknown> | undefined)?.value_for_money,
        ),
      },
      filter_tags: normalizeFeatureTagEvalItems(parsed.filter_tags),
      gender_group_popularity: normalizeFeatureTagEvalItems(parsed.gender_group_popularity),
      generated_at: new Date().toISOString(),
      input_snapshot: input,
      model_name: this.model,
      nationality_popularity: normalizeFeatureTagEvalItems(parsed.nationality_popularity),
      overall_confidence_score: clampScore(parsed.overall_confidence_score, 1),
      raw_ai_response: parsed,
      review_stats: {
        analyzed_google_review_count: Array.isArray((input as Record<string, unknown>).google_reviews)
          ? ((input as Record<string, unknown>).google_reviews as unknown[]).length
          : 0,
        analyzed_tabelog_review_count: Array.isArray((input as Record<string, unknown>).tabelog_reviews)
          ? ((input as Record<string, unknown>).tabelog_reviews as unknown[]).length
          : 0,
        total_google_review_count:
          typeof (input as Record<string, unknown>).total_google_review_count === 'number'
            ? ((input as Record<string, unknown>).total_google_review_count as number)
            : 0,
        total_tabelog_review_count:
          typeof (input as Record<string, unknown>).total_tabelog_review_count === 'number'
            ? ((input as Record<string, unknown>).total_tabelog_review_count as number)
            : 0,
      },
      store_ref:
        ((input as Record<string, unknown>).store_ref as StoreEvalOutput['store_ref']) ?? {
          store_dir_name: '',
          tabelog_store_id: null,
        },
      summary: {
        en: cleanText(summary.en),
        ja: cleanText(summary.ja),
        ko: cleanText(summary.ko),
      },
    }
  }
}

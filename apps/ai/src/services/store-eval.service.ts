import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import type { FeatureTagEvalItem, ScalarScore } from '../types/store-eval.types'

type EvalInput = Record<string, unknown>

const FEATURE_TAG_ALLOWED_VALUES = {
  drink: [
    'beer',
    'wine',
    'rice_wine',
    'fruit_fermented',
    'whiskey',
    'vodka',
    'gin',
    'rum',
    'tequila',
    'mezcal',
    'brandy',
    'asian_spirits',
    'fruit_liqueur',
    'herbal_liqueur',
    'cream_liqueur',
    'nut_liqueur',
    'coffee_liqueur',
    'highball',
    'sour',
    'classic',
    'tropical',
    'agave_based',
    'non_alcoholic',
  ],
  purpose: [
    'drink_alone',
    'opposite_sex_talk',
    'just_talk',
    'meet_people',
    'travel_friendly',
    'dining_together',
    'dining_family',
    'exploration',
  ],
  store_type: [
    'tachinomi',
    'snack_bar',
    'yakitori',
    'izakaya',
    'bar',
    'restaurant',
    'ramen',
    'yatai',
  ],
  mood: [
    'quiet',
    'lively',
    'cozy',
    'romantic',
    'local',
    'casual',
    'premium',
    'retro',
    'hidden',
  ],
  age_group: [
    'early_20s',
    'mid_20s',
    'late_20s',
    'early_30s',
    'mid_30s',
    'late_30s',
    'early_40s',
    'mid_40s',
    'late_40s',
    '50s_plus',
  ],
  budget: ['low_price', 'reasonable_price'],
  nationality: [
    'japanese',
    'korean',
    'chinese',
    'taiwanese',
    'southeast_asian',
    'westerner',
  ],
  gender_group: ['women', 'men', 'mixed'],
  companions: ['solo', 'couple', 'friends', 'coworkers', 'family', 'group'],
  food: [
    'yakitori',
    'seafood',
    'sashimi',
    'oden',
    'ramen',
    'meat',
    'fried_food',
    'vegetable',
    'local_food',
    'small_dishes',
    'meal',
  ],
} as const

type FeatureTagType = keyof typeof FEATURE_TAG_ALLOWED_VALUES

function isAllowedFeatureTagValue(type: string, value: string) {
  if (!(type in FEATURE_TAG_ALLOWED_VALUES)) return false
  return (FEATURE_TAG_ALLOWED_VALUES[type as FeatureTagType] as readonly string[]).includes(value)
}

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

  constructor(args: {
    cause: Error
    passName: EvalPassName
    rawResponses: string[]
  }) {
    super(args.cause.message)
    this.name = 'StoreEvalParseError'
    this.passName = args.passName
    this.rawResponses = args.rawResponses
  }
}

type StoreEvalServiceOptions = {
  evidenceEnabled?: boolean
  evaluationTargets?: readonly string[]
  parseRetryAttempts?: number
  reasonMaxChars?: number
  summaryMaxChars?: number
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
  value: unknown
}): ScalarScore {
  const { evidenceEnabled, value } = args
  const source =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    confidence_score: clampScore(source.confidence_score, 1),
    evidence: normalizeEvidence(source.evidence, evidenceEnabled),
    reason: cleanText(source.reason),
    score: clampScore(source.score, 10),
  }
}

function normalizeFeatureTagEvalItem(args: {
  evidenceEnabled: boolean
  value: unknown
}): FeatureTagEvalItem | null {
  const { evidenceEnabled, value } = args
  const source =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : null
  if (!source) return null

  const type = cleanText(source.type)
  const itemValue = cleanText(source.value)
  if (!type || !itemValue) return null
  if (!isAllowedFeatureTagValue(type, itemValue)) return null

  return {
    confidence_score: clampScore(source.confidence_score, 1),
    evidence: normalizeEvidence(source.evidence, evidenceEnabled),
    negative_score: clampScore(source.negative_score, 10),
    reason: cleanText(source.reason),
    score: clampScore(source.score, 10),
    source: 'ai',
    type,
    value: itemValue,
    weight: clampScore(source.weight, 1),
  }
}

function normalizeFeatureTagEvalItems(args: {
  evidenceEnabled: boolean
  value: unknown
}) {
  const { evidenceEnabled, value } = args
  if (!Array.isArray(value)) return []
  return value
    .map((item) =>
      normalizeFeatureTagEvalItem({
        evidenceEnabled,
        value: item,
      }),
    )
    .filter((item): item is FeatureTagEvalItem => item != null)
}

function buildCorePrompt(args: {
  evaluationTargets: readonly string[]
  input: EvalInput
  reasonMaxChars: number
  summaryMaxChars: number
}) {
  const { evaluationTargets, input, reasonMaxChars, summaryMaxChars } = args
  const allowedLines = [
    `Allowed drink values: ${FEATURE_TAG_ALLOWED_VALUES.drink.join(', ')}.`,
    `Allowed purpose values: ${FEATURE_TAG_ALLOWED_VALUES.purpose.join(', ')}.`,
    `Allowed store_type values: ${FEATURE_TAG_ALLOWED_VALUES.store_type.join(', ')}.`,
    `Allowed mood values: ${FEATURE_TAG_ALLOWED_VALUES.mood.join(', ')}.`,
    `Allowed age_group values: ${FEATURE_TAG_ALLOWED_VALUES.age_group.join(', ')}.`,
    `Allowed budget values: ${FEATURE_TAG_ALLOWED_VALUES.budget.join(', ')}.`,
    `Allowed nationality values: ${FEATURE_TAG_ALLOWED_VALUES.nationality.join(', ')}.`,
    `Allowed gender_group values: ${FEATURE_TAG_ALLOWED_VALUES.gender_group.join(', ')}.`,
    `Allowed companions values: ${FEATURE_TAG_ALLOWED_VALUES.companions.join(', ')}.`,
    `Allowed food values: ${FEATURE_TAG_ALLOWED_VALUES.food.join(', ')}.`,
  ]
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
    `Use these as the main themes for summary writing: ${evaluationTargets.join(', ')}.`,
    'Apply those themes mainly when writing the summary, not as a request to change the JSON schema.',
    'Still return the existing JSON schema exactly.',
    'Use filter_tags mainly for drink-type and mood-related tags.',
    'Use only information that is explicitly present in the input.',
    'Never guess or fill gaps with outside knowledge, stereotypes, genre assumptions, or typical pairings.',
    'Do not infer any specific drink, food, menu item, or store_type from genre or store name alone.',
    'A specific drink or food tag is allowed only when the provided menu, review, or rating text directly supports it.',
    'If representative menus are empty, do not invent drink recommendations, food pairings, or signature items.',
    'If evidence is sparse, return fewer filter_tags rather than making plausible guesses.',
    'If there is no explicit evidence for a target, set its score to 0.',
    'If evidence is absent, confidence_score must be 0.0 to 0.1.',
    'If evidence is only genre-level or name-level, confidence_score must still stay within 0.0 to 0.1.',
    'If a rating is based on a very small vote_count, treat it as weak evidence and lower confidence_score.',
    'If vote_count is missing, do not assume it is large.',
    'Do not use neutral or midpoint scores when evidence is missing.',
    'Missing evidence is not weak positive evidence.',
    'Treat quiet_drinking and small_talk as the main support fields for atmosphere.',
    'For solo_drinking, opposite_sex_talk, value_for_money, and gender_group_popularity, stay conservative unless the evidence is unusually strong.',
    'Use the compact input only. Do not infer from missing data.',
    'Do not use payments, images, detailed address, google_url, or generic unused metadata.',
    'Use low confidence when evidence is sparse, especially for age and gender.',
    `Keep every reason in simple English, keyword-like, within ${reasonMaxChars} characters.`,
    'Style: extremely casual, energetic, and friendly local guide persona.',
    'Tone: use a vibrant social-media-friendly local recommendation vibe.',
    'Use 2 short natural sentences per language when helpful.',
    'Let the summary emphasize drink recommendations, drink taste, store atmosphere, popularity, and likely age-group appeal.',
    'Do not mention sparse data, limited information, uncertainty, or that something merely appears/seems suitable.',
    'Do not include the store name in the summary text.',
    'Use available signals conservatively and literally, including store name, genre, menu, ratings, seats, and reviews.',
    'If the store name is Japanese, localize it naturally for ko/en summaries; keep English names as-is.',
    'Emojis: actively use 1-3 relevant emojis per summary when natural, such as 🍺 ✨ 👍🏻 🍶.',
    'For Korean, use an energetic casual style such as "~에요!", "~답니다!", "~네요!", or "~추천해요!".',
    'Avoid passive or uncertain phrases like "~인 것 같아요", "~될 것 같아요", "seems", or "appears". Use active confident phrasing.',
    'Naturally mix in friendly phrases like "딱이에요!", "강추!", or "꼭 들러보세요" when they fit.',
    'Prefer everyday Korean words such as "수다" or "이야기 나누기" over stiff words like "담소".',
    'Prefer natural Korean phrases like "서서 마시는 공간" or "타치노미" over awkward loanword phrasing.',
    'Feel free to use punctuation actively, including ! and ?, when they genuinely improve the tone.',
    'Avoid stiff AI phrasing, awkward suffixes, exaggerated friendliness, repeated phrasing, and generic review-template wording.',
    'When evidence is sparse, keep the summary generic and atmosphere-focused. Do not mention specific drinks, dishes, pairings, or popularity groups unless directly supported by the input.',
    `Keep each summary field within about ${summaryMaxChars} characters without being cut off mid-sentence.`,
    'Return this strict JSON shape:',
    '{"summary":{"ja":string,"ko":string,"en":string},"overall_confidence_score":number,"core_scores":{"drink_quality":Score,"quiet_drinking":Score,"small_talk":Score,"solo_drinking":Score,"opposite_sex_talk":Score,"value_for_money":Score},"age_group_popularity":[TagItem],"gender_group_popularity":[TagItem],"filter_tags":[TagItem]}',
    'Score = {"score":0-10,"confidence_score":0-1,"reason":string,"evidence":{}}',
    'TagItem = {"type":string,"value":string,"score":0-10,"negative_score":0-10,"confidence_score":0-1,"weight":0-1,"reason":string,"evidence":{}}',
    'Always return evidence as an empty object {}.',
    ...allowedLines,
    'IMPORTANT: For any TagItem, the value MUST be one of the allowed values for that type. If you cannot map confidently, omit the tag.',
    'Mapping guidance examples:',
    '- レモンサワー -> type:"drink", value:"sour"',
    '- ハイボール -> type:"drink", value:"highball"',
    '- 日本酒/地酒 -> type:"drink", value:"rice_wine"',
    '- 焼酎 -> type:"drink", value:"asian_spirits"',
    '- 餃子/唐揚げ/揚げ物 -> type:"food", value:"fried_food" OR "small_dishes" (choose best fit, otherwise omit)',
    'Allowed filter tag types only: drink, purpose, store_type, mood, budget, gender_group, companions, food.',
    'Compact input notes:',
    '- r rows are [type, score, vote_count?]. vote_count may be null/undefined.',
    `Input JSON: ${JSON.stringify(input)}`,
  ].join('\n')
}

function buildNationalityPrompt(args: {
  input: EvalInput
  reasonMaxChars: number
}) {
  const { input, reasonMaxChars } = args
  return [
    'You estimate which national groups are most likely to favor or visibly appear in a Japanese drinking venue.',
    'Return JSON only.',
    'Use only the provided Google review evidence and compact venue context.',
    'Do not overclaim. If evidence is weak, return low confidence and fewer tags.',
    `Keep every reason in simple English, keyword-like, within ${reasonMaxChars} characters.`,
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
  private readonly evaluationTargets: readonly string[]
  private readonly reasonMaxChars: number
  private readonly summaryMaxChars: number

  constructor(
    private readonly client: LLMClient,
    private readonly model: string,
    options: StoreEvalServiceOptions = {},
  ) {
    this.parseRetryAttempts = options.parseRetryAttempts ?? 1
    this.evidenceEnabled = options.evidenceEnabled ?? false
    this.evaluationTargets = options.evaluationTargets ?? []
    this.reasonMaxChars = options.reasonMaxChars ?? 50
    this.summaryMaxChars = options.summaryMaxChars ?? 220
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
        const cause = error instanceof Error ? error : new Error(String(error))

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
          content: buildCorePrompt({
            evaluationTargets: this.evaluationTargets,
            input,
            reasonMaxChars: this.reasonMaxChars,
            summaryMaxChars: this.summaryMaxChars,
          }),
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
        value: parsed.age_group_popularity,
      }),
      core_scores: {
        drink_quality: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.drink_quality,
        }),
        opposite_sex_talk: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.opposite_sex_talk,
        }),
        quiet_drinking: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.quiet_drinking,
        }),
        small_talk: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.small_talk,
        }),
        solo_drinking: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.solo_drinking,
        }),
        value_for_money: normalizeScalarScore({
          evidenceEnabled: this.evidenceEnabled,
          value: (parsed.core_scores as Record<string, unknown> | undefined)
            ?.value_for_money,
        }),
      },
      filter_tags: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        value: parsed.filter_tags,
      }),
      gender_group_popularity: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        value: parsed.gender_group_popularity,
      }),
      overall_confidence_score: clampScore(parsed.overall_confidence_score, 1),
      raw: parsed,
      raw_text: rawText,
      summary: {
        en: cleanText(summary.en),
        ja: cleanText(summary.ja),
        ko: cleanText(summary.ko),
      },
    }
  }

  async evaluateNationality(input: EvalInput): Promise<NationalityEvalResult> {
    const { parsed, rawText } = await this.requestJsonWithRetry({
      messages: [
        {
          content:
            'You are a precise venue nationality-signal evaluator. Output JSON only.',
          role: 'system',
        },
        {
          content: buildNationalityPrompt({
            input,
            reasonMaxChars: this.reasonMaxChars,
          }),
          role: 'user',
        },
      ],
      passName: 'nationality',
    })

    return {
      nationality_popularity: normalizeFeatureTagEvalItems({
        evidenceEnabled: this.evidenceEnabled,
        value: parsed.nationality_popularity,
      }),
      raw: parsed,
      raw_text: rawText,
    }
  }
}

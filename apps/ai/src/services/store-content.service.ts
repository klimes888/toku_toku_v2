import type { LLMClient } from '@repo/ai'
import type { LocalizedText } from '@repo/types'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import { buildCompactStoreContentPayload } from './preprocess.service'
import type {
  StoreAddress,
  StoreContentInput,
} from '../types/store-content.types'

type GeneratedJaContent = {
  descript_ja: string
  sub_descript_ja: string
  notice_ja: string[]
  summary_ja: string
  ai_rating: number | null
  ai_rating_confidence_score: number
  ai_rating_reason_ja: string
}

type TranslationResponse = {
  en?: string
  ko?: string
}

type AddressTranslationResponse = {
  en?: StoreAddress
  ko?: StoreAddress
}

export class StoreContentJsonParseError extends Error {
  readonly response: string
  readonly stage: string

  constructor(args: { cause: unknown; response: string; stage: string }) {
    const message =
      args.cause instanceof Error ? args.cause.message : String(args.cause)
    super(message)
    this.name = 'StoreContentJsonParseError'
    this.response = args.response
    this.stage = args.stage
    this.cause = args.cause
  }
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function normalizeAddress(value: unknown): StoreAddress {
  if (!value || typeof value !== 'object') {
    return {}
  }

  const address = value as Record<string, unknown>
  return {
    address_country: cleanText(address.address_country) || null,
    address_locality: cleanText(address.address_locality) || null,
    address_region: cleanText(address.address_region) || null,
    postal_code: cleanText(address.postal_code) || null,
    street_address: cleanText(address.street_address) || null,
  }
}

function parseJsonOrThrow<T>(args: { response: string; stage: string }): T {
  try {
    return parseJsonObject<T>(args.response)
  } catch (error) {
    throw new StoreContentJsonParseError({
      cause: error,
      response: args.response,
      stage: args.stage,
    })
  }
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

function buildGenerationPrompt(input: StoreContentInput) {
  const compact = buildCompactStoreContentPayload(input)

  return [
    'You generate Japanese store content and a conservative AI rating for a dining venue record.',
    'Return JSON only with shape:',
    '{"descript_ja": string, "sub_descript_ja": string, "summary_ja": string, "notice_ja": string[], "ai_rating": number|null, "ai_rating_confidence_score": number, "ai_rating_reason_ja": string}.',
    'Rules:',
    '- descript_ja: 1 to 2 sentences. Write a warm, modern, user-facing intro for people in their mid-to-late 20s.',
    '-   If descript_ja has 2 sentences, separate the sentences with a single newline character (\\n) for clean UI display.',
    '-   Do not merely summarize ingredients or facts. Lead with the eating/drinking scene, atmosphere, or the strongest supported reason to choose this place.',
    '-   Use natural Japanese guide-copy, not catalog copy. It should feel like a real person recommending the place.',
    '-   Keep it grounded: no unsupported hype, fame, trendiness, date suitability, or popularity claims.',
    '- sub_descript_ja: 2 to 4 sentences. Expand descript_ja with concrete, scannable details that help the user decide whether to visit.',
    '-   Separate each sentence or logical paragraph with a single newline character (\\n). Do not use bullet points.',
    '-   Keep the order user-centered: what to eat/drink -> what the place feels good for -> practical notes.',
    '-   Mention the most relevant supported facts among signature menus, drinks, courses, price/value, seating, atmosphere, lunch/dinner use, group/solo use, and limitations.',
    '-   Do not repeat descript_ja verbatim. Add details that were not already used in descript_ja.',
    '-   Avoid stiff catalog phrases. Prefer warm, casual guide-copy with rhythm and natural pauses.',
    '-   If evidence is sparse, write fewer sentences and focus only on confirmed menus/atmosphere.',
    '- summary_ja: 1 to 2 short sentences. Write a quick recommendation snippet for card/list UI: who should choose this place and why.',
    '-   Lead with the strongest supported reason to visit. Make it easy to scan.',
    '-   Prefer patterns like "〜を食べたい日に", "〜で一杯やりたいとき", "〜使いにちょうどいい" when supported.',
    '-   Do not introduce new facts that are absent from descript_ja/sub_descript_ja/input.',
    '-   Do not overclaim popularity, trendiness, date suitability, gender/age fit, or local fame unless directly supported.',
    '-   If evidence is sparse, keep it broad and practical rather than promotional.',
    '- notice_ja: 0 to 3 lines. Each line is a short user-facing caution (e.g., smoking, noisy, salty, cash-only).',
    '  - Only include a notice line when clearly supported by provided reviews/menus/data.',
    '  - If evidence is limited or subjective, hedge phrasing (e.g., "〜と感じる人もいます").',
    '- ai_rating: a conservative overall score from 0.0 to 5.0 (one decimal).',
    '  - If there is insufficient evidence (few/no reviews and weak signals), set ai_rating to null.',
    '  - Do not copy Tabelog/Google scores directly; synthesize from available signals.',
    '- ai_rating_confidence_score: 0.0 to 1.0 reflecting evidence strength.',
    '- ai_rating_reason_ja: <= 80 chars; explain why rating is null/low-confidence when applicable.',
    '- Use only the provided data.',
    '- Tone examples to prefer: "まずは〜から", "〜の日にちょうどいい", "気軽に寄れる", "一杯やりたい", "お酒が進む", "肩肘張らずに".',
    '- Tone examples to avoid: "楽しめます", "適しています", "対応します", "評判もあります", "用意されています", "注意してください" when they sound like a translated catalog.',
    '- Emoji policy for generated Japanese: normally avoid emoji in Japanese fields unless the input itself has a playful tone. The Korean translation prompt may add light food/drink emoji later.',
    '- Newline policy: descript_ja and sub_descript_ja may contain \\n. Use it intentionally to improve readability, not after every phrase.',
    '- Compact payload schema:',
    '  s=[name_ja, descript_ja, sub_descript_ja, summary_ja, price_avg, total_rating, categories[], address_ja]',
    '  g=[[name_ja, description_ja], ...]',
    '  m=[[group_name_ja, title_ja, description_ja, price_text, is_signature(0|1), type(f|d|p)], ...]',
    '  r=[[type, score], ...]',
    '  p=[[type, label, value], ...]',
    '  rc=[tabelog_review_total_count, google_review_total_count]',
    '  rt=[[rating, meal_type, visit_date, title, comment], ...]',
    '  rg=[[rating_aria_label, review_date, review_text], ...]',
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
  ].join('\n')
}

function buildFieldTranslationPrompt(args: {
  field: 'name' | 'descript' | 'sub_descript' | 'summary'
  sourceText: string
}) {
  const fieldGuidance =
    args.field === 'name'
      ? 'Preserve proper nouns and store names. Prefer transliteration over semantic rewriting.'
      : [
          'Do not produce literal translation Korean. Rewrite the Korean as warm, natural, user-facing copy for people in their mid-to-late 20s.',
          'Keep the facts faithful to the Japanese source, but localize the phrasing so it sounds written by a Korean editor, not translated by AI.',
          'Lead with scenes, mood, and reasons to choose the place rather than stiff factual listing.',
          'Avoid Korean translation-style endings and phrases such as "즐길 수 있습니다", "적합합니다", "수용할 수 있습니다", "평판이 좋으며", "준비되어 있어", "주의해야 하며", "연회 이용이 가능합니다".',
          'Prefer natural Korean phrases such as "일단 ~부터", "~ 생각나는 날", "~한 날", "편하게 한잔", "부담 없이", "가볍게 들르기 좋은", "술이 잘 붙는", "먼저 보는 게 좋아요", "챙겨두면 좋아요" when supported.',
          'Food/drink emoji are allowed in Korean only when they improve scanability and feel natural. Use at most 1 emoji per sentence and at most 2 emojis total. Allowed examples: 🍺, 🍻, 🍾, 🍖, 🍤, 🍜.',
          'Use punctuation such as ·, /, parentheses, and short fragments when they improve readability. Do not overdecorate.',
          'Preserve newline structure from the Japanese source when it improves readability. For descript/sub_descript Korean, keep sentence or logical paragraph breaks as \\n rather than merging everything into one block.',
          'Do not add unsupported hype, popularity, local fame, date suitability, age/gender fit, or viral/trendy claims.',
        ].join(' ')

  return [
    `Translate the following Japanese ${args.field} into English and Korean. For Korean, rewrite as localized editorial copy rather than literal translation when field is not name.`,
    'Return JSON only with shape: {"en": string, "ko": string}.',
    fieldGuidance,
    `source: ${args.sourceText}`,
  ].join('\n')
}

function buildAddressTranslationPrompt(address: StoreAddress) {
  return [
    'Translate the following Japanese address into English and Korean.',
    'Preserve the address as a structured object. Do not collapse it into a single line string.',
    'Return JSON only with shape:',
    '{"en":{"postal_code":string,"address_region":string,"address_locality":string,"street_address":string,"address_country":string},"ko":{"postal_code":string,"address_region":string,"address_locality":string,"street_address":string,"address_country":string}}',
    'Rules:',
    '- Keep the same field structure as the source.',
    '- Translate values faithfully by field.',
    '- Use Google Maps style place naming as the primary standard for regions, cities, wards, districts, stations, and streets.',
    '- For administrative place names, preserve common romanization or conventional names rather than semantically translating the name.',
    '- If a place name is ambiguous, prefer transliteration over meaning-based translation.',
    '- Do not translate place-name components too creatively. For example, keep names like Hakata, Tenjin, Nakasu, Daimyo, Yakuin, Fukuoka, Chuo Ward, Hakata Ward in their common map-style forms.',
    '- For Korean, use common Korean place-name conventions when established, such as 후쿠오카, 하카타, 텐진, 나카스, 다이묘, 야쿠인. If no common Korean name exists, transliterate from Japanese.',
    '- For English, use common Google Maps-style romanization. Keep administrative suffixes readable, such as Fukuoka Prefecture, Fukuoka City, Hakata Ward, Chuo Ward.',
    '- Keep postal_code and address_country unchanged when present.',
    '- Do not invent missing fields. Use empty string when a value is missing.',
    `source: ${JSON.stringify(address)}`,
  ].join('\n')
}

export class StoreContentService {
  constructor(
    private readonly client: LLMClient,
    private readonly generationModel: string,
    private readonly translationModel: string,
  ) {}

  async generateJapaneseContent(
    input: StoreContentInput,
  ): Promise<GeneratedJaContent> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content:
            'You are a precise Japanese dining venue editor. Output JSON only.',
          role: 'system',
        },
        {
          content: buildGenerationPrompt(input),
          role: 'user',
        },
      ],
      model: this.generationModel,
      ...(supportsCustomTemperature(this.generationModel)
        ? { temperature: 0.2 }
        : {}),
    })

    const payload = parseJsonOrThrow<GeneratedJaContent>({
      response,
      stage: 'generateJapaneseContent',
    })
    return {
      descript_ja: cleanText(payload.descript_ja),
      sub_descript_ja: cleanText(payload.sub_descript_ja),
      notice_ja: Array.isArray(payload.notice_ja)
        ? payload.notice_ja
            .map((line) => cleanText(line))
            .filter(Boolean)
            .slice(0, 3)
        : [],
      summary_ja: cleanText(payload.summary_ja),
      ai_rating:
        typeof payload.ai_rating === 'number' &&
        Number.isFinite(payload.ai_rating)
          ? payload.ai_rating
          : null,
      ai_rating_confidence_score:
        typeof payload.ai_rating_confidence_score === 'number' &&
        Number.isFinite(payload.ai_rating_confidence_score)
          ? Math.max(0, Math.min(1, payload.ai_rating_confidence_score))
          : 0,
      ai_rating_reason_ja: cleanText(payload.ai_rating_reason_ja),
    }
  }

  async translateField(args: {
    field: 'name' | 'descript' | 'sub_descript' | 'summary'
    sourceText: string
  }): Promise<LocalizedText> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise translator. Output JSON only.',
          role: 'system',
        },
        {
          content: buildFieldTranslationPrompt(args),
          role: 'user',
        },
      ],
      model: this.translationModel,
      ...(supportsCustomTemperature(this.translationModel)
        ? { temperature: 0 }
        : {}),
    })

    const payload = parseJsonOrThrow<TranslationResponse>({
      response,
      stage: 'translateField',
    })
    return {
      en: cleanText(payload.en),
      ja: cleanText(args.sourceText),
      ko: cleanText(payload.ko),
    }
  }

  async translateNotice(
    linesJa: string[],
  ): Promise<{ en: string; ja: string; ko: string }> {
    const ja = linesJa
      .map((line) => cleanText(line))
      .filter(Boolean)
      .slice(0, 3)
      .join('\n')
    if (!ja) {
      return { en: '', ja: '', ko: '' }
    }

    const response = await this.client.createChatCompletion({
      messages: [
        {
          content:
            'You translate short user-facing caution notes. Output JSON only.',
          role: 'system',
        },
        {
          content: [
            'Translate the following Japanese notice lines into English and Korean.',
            'Keep line breaks; keep up to 3 lines.',
            'Do not add new facts. Keep hedging when present.',
            'Return JSON only with shape: {"en": string, "ko": string}.',
            `source:\n${ja}`,
          ].join('\n'),
          role: 'user',
        },
      ],
      model: this.translationModel,
      ...(supportsCustomTemperature(this.translationModel)
        ? { temperature: 0 }
        : {}),
    })

    const payload = parseJsonOrThrow<TranslationResponse>({
      response,
      stage: 'translateNotice',
    })
    return {
      en: cleanText(payload.en),
      ja,
      ko: cleanText(payload.ko),
    }
  }

  async translateAddress(address: StoreAddress): Promise<{
    en: StoreAddress
    ja: StoreAddress
    ko: StoreAddress
    raw_response: string | null
    valid_json: boolean
  }> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content:
            'You translate structured addresses faithfully. Output JSON only.',
          role: 'system',
        },
        {
          content: buildAddressTranslationPrompt(address),
          role: 'user',
        },
      ],
      model: this.translationModel,
      ...(supportsCustomTemperature(this.translationModel)
        ? { temperature: 0 }
        : {}),
    })

    let payload: AddressTranslationResponse | null = null
    try {
      payload = parseJsonObject<AddressTranslationResponse>(response)
    } catch {
      payload = null
    }

    if (!payload) {
      return {
        en: {},
        ja: address,
        ko: {},
        raw_response: response,
        valid_json: false,
      }
    }

    return {
      en: normalizeAddress(payload.en),
      ja: address,
      ko: normalizeAddress(payload.ko),
      raw_response: null,
      valid_json: true,
    }
  }
}

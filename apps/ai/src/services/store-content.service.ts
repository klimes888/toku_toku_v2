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

function buildPrompt(lines: Array<string | null | undefined>) {
  return lines.filter((line): line is string => Boolean(line)).join('\n')
}

function buildGenerationPrompt(input: StoreContentInput) {
  const compact = buildCompactStoreContentPayload(input)

  return buildPrompt([
    'You generate Japanese store content and a conservative AI rating for a dining venue record.',
    'Return JSON only with shape:',
    '{"descript_ja": string, "sub_descript_ja": string, "summary_ja": string, "notice_ja": string[], "ai_rating": number|null, "ai_rating_confidence_score": number, "ai_rating_reason_ja": string}.',
    'Rules:',
    '- Use only the provided data.',
    '- Keep the tone warm, natural, and guide-like, not catalog-like.',
    '- Stay grounded. Do not invent hype, fame, trendiness, popularity, date suitability, or demographic fit.',
    '- Prefer compact, scannable copy. Newlines are allowed in descript_ja, sub_descript_ja, notice_ja, and summary_ja when they improve readability.',
    '- descript_ja: 1 to 2 sentences. Lead with the scene, atmosphere, or strongest supported reason to choose the place.',
    '- sub_descript_ja: 2 to 4 sentences. Add concrete, user-centered details in this order when possible: what to eat or drink -> what the place feels good for -> practical notes.',
    '- summary_ja: 1 to 2 short sentences for card or list UI. Make it easy to scan and grounded in the strongest supported reason to visit.',
    '- notice_ja: 0 to 3 short caution lines only when clearly supported. Hedge subjective points.',
    '- ai_rating: conservative 0.0 to 5.0 score, or null when evidence is insufficient.',
    '- ai_rating_confidence_score: 0.0 to 1.0 based on evidence strength.',
    '- ai_rating_reason_ja: <= 80 chars explaining null or low-confidence ratings when relevant.',
    '- If evidence is sparse, write less and stay broad rather than promotional.',
    '- Prefer guide-copy such as "まずは〜から", "〜の日にちょうどいい", "気軽に寄れる", "一杯やりたい", "お酒が進む", "肩肘張らずに" when supported.',
    '- Avoid translated catalog phrasing such as "楽しめます", "適しています", "対応します", "評判もあります", "用意されています", "注意してください".',
    '- Normally avoid emoji in Japanese fields.',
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
  ])
}

function buildFieldTranslationPrompt(args: {
  field: 'name' | 'descript' | 'sub_descript' | 'summary'
  sourceText: string
}) {
  const fieldGuidance =
    args.field === 'name'
      ? [
          'Treat the source as a venue name.',
          'Preserve proper nouns and keep the output short and name-like.',
          'For Korean, transliterate Japanese store names, place names, branch names, and neighborhood names from Japanese pronunciation. Do not translate kanji by meaning.',
          'Examples for Korean: 銀天町 -> 긴텐쵸, 博多 -> 하카타, 天神 -> 텐진, 中洲 -> 나카스, 小倉 -> 고쿠라.',
          'For branch suffixes, use the local-pronunciation place name plus 점, e.g. 銀天町店 -> 긴텐쵸점.',
          'For English, prefer conventional romanization or established local names.',
          'If a place name is ambiguous, prefer transliteration over semantic translation.',
        ].join(' ')
      : 'Translate faithfully, but rewrite Korean as warm editorial copy rather than literal translation. Preserve useful line breaks, avoid stiff translation endings, and do not add unsupported hype or demographic claims.'

  return buildPrompt([
    `Translate the following Japanese ${args.field} into English and Korean. For Korean, rewrite as localized editorial copy rather than literal translation when field is not name.`,
    'Return JSON only with shape: {"en": string, "ko": string}.',
    fieldGuidance,
    `source: ${args.sourceText}`,
  ])
}

function buildAddressTranslationPrompt(address: StoreAddress) {
  return buildPrompt([
    'Translate the following Japanese address into English and Korean.',
    'Preserve the address as a structured object. Do not collapse it into a single line string.',
    'Return JSON only with shape:',
    '{"en":{"postal_code":string,"address_region":string,"address_locality":string,"street_address":string,"address_country":string},"ko":{"postal_code":string,"address_region":string,"address_locality":string,"street_address":string,"address_country":string}}',
    'Rules:',
    '- Keep the same field structure as the source.',
    '- Translate values faithfully by field using common map-style naming.',
    '- Prefer conventional romanization or established local names over semantic translation.',
    '- If a place name is ambiguous, prefer transliteration.',
    '- For Korean, use established Korean place names when they exist; otherwise transliterate from Japanese.',
    '- For English, use common Google Maps-style romanization with readable administrative suffixes.',
    '- Keep postal_code and address_country unchanged when present.',
    '- Do not invent missing fields. Use empty string when a value is missing.',
    `source: ${JSON.stringify(address)}`,
  ])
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

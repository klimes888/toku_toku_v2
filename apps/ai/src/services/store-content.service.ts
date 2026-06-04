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

function parseJsonOrThrow<T>(args: {
  response: string
  stage: string
}): T {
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
    '- descript_ja: 1 to 2 sentences, factual, concise, no hype, no unsupported claims.',
    '- sub_descript_ja: 2 to 4 sentences, expands descript_ja with concrete details from provided data.',
    '- summary_ja: 1 to 2 sentences, recommendation-friendly, avoid hype; include caveats when evidence is weak.',
    '- notice_ja: 0 to 3 lines. Each line is a short user-facing caution (e.g., smoking, noisy, salty, cash-only).',
    '  - Only include a notice line when clearly supported by provided reviews/menus/data.',
    '  - If evidence is limited or subjective, hedge phrasing (e.g., "〜と感じる人もいます").',
    '- ai_rating: a conservative overall score from 0.0 to 5.0 (one decimal).',
    '  - If there is insufficient evidence (few/no reviews and weak signals), set ai_rating to null.',
    '  - Do not copy Tabelog/Google scores directly; synthesize from available signals.',
    '- ai_rating_confidence_score: 0.0 to 1.0 reflecting evidence strength.',
    '- ai_rating_reason_ja: <= 80 chars; explain why rating is null/low-confidence when applicable.',
    '- Use only the provided data.',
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
  field: 'name' | 'descript' | 'summary'
  sourceText: string
}) {
  const fieldGuidance =
    args.field === 'name'
      ? 'Preserve proper nouns and store names. Prefer transliteration over semantic rewriting.'
      : 'Keep the meaning faithful and concise. Do not add new facts.'

  return [
    `Translate the following Japanese ${args.field} into English and Korean.`,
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
    field: 'name' | 'descript' | 'summary'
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

  async translateAddress(
    address: StoreAddress,
  ): Promise<{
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

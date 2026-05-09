import type { LLMClient } from '@repo/ai'
import type { LocalizedText } from '@repo/types'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import {
  buildCompactStoreContentPayload,
} from './preprocess.service'
import type { StoreAddress, StoreContentInput } from '../types/store-content.types'

type GeneratedJaContent = {
  descript_ja: string
  summary_ja: string
}

type TranslationResponse = {
  en?: string
  ko?: string
}

type AddressTranslationResponse = {
  en?: StoreAddress
  ko?: StoreAddress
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

function buildGenerationPrompt(input: StoreContentInput) {
  const compact = buildCompactStoreContentPayload(input)

  return [
    'You generate factual Japanese store content for a dining venue record.',
    'Return JSON only with shape: {"descript_ja": string, "summary_ja": string}.',
    'Rules:',
    '- descript_ja: 2 to 4 sentences, factual, concise, no hype, no unsupported claims.',
    '- summary_ja: 1 to 2 sentences, shorter than descript_ja, listing friendly.',
    '- Use only the provided data.',
    '- Compact payload schema:',
    '  s=[name_ja, descript_ja, sub_descript_ja, summary_ja, price_avg, total_rating, categories[], address_ja]',
    '  g=[[name_ja, description_ja], ...]',
    '  m=[[group_name_ja, title_ja, description_ja, price_text, is_signature(0|1), type(f|d|p)], ...]',
    '  r=[[type, score], ...]',
    '  p=[[type, label, value], ...]',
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

  async generateJapaneseContent(input: StoreContentInput): Promise<GeneratedJaContent> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise Japanese dining venue editor. Output JSON only.',
          role: 'system',
        },
        {
          content: buildGenerationPrompt(input),
          role: 'user',
        },
      ],
      model: this.generationModel,
      temperature: 0.2,
    })

    const payload = parseJsonObject<GeneratedJaContent>(response)
    return {
      descript_ja: cleanText(payload.descript_ja),
      summary_ja: cleanText(payload.summary_ja),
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
      temperature: 0,
    })

    const payload = parseJsonObject<TranslationResponse>(response)
    return {
      en: cleanText(payload.en),
      ja: cleanText(args.sourceText),
      ko: cleanText(payload.ko),
    }
  }

  async translateAddress(address: StoreAddress): Promise<{ en: StoreAddress; ja: StoreAddress; ko: StoreAddress }> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You translate structured addresses faithfully. Output JSON only.',
          role: 'system',
        },
        {
          content: buildAddressTranslationPrompt(address),
          role: 'user',
        },
      ],
      model: this.translationModel,
      temperature: 0,
    })

    const payload = parseJsonObject<AddressTranslationResponse>(response)
    return {
      en: normalizeAddress(payload.en),
      ja: address,
      ko: normalizeAddress(payload.ko),
    }
  }
}

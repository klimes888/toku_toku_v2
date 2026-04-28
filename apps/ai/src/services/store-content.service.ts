import type { LLMClient } from '@repo/ai'
import type { LocalizedText } from '@repo/types'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import type { StoreAddressJa, StoreContentInput } from '../types/store-content.types'

type GeneratedJaContent = {
  descript_ja: string
  summary_ja: string
}

type TranslationResponse = {
  en?: string
  ko?: string
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function stringifyAddress(address: StoreAddressJa) {
  return [
    cleanText(address.postal_code),
    cleanText(address.address_region),
    cleanText(address.address_locality),
    cleanText(address.street_address),
    cleanText(address.address_country),
  ]
    .filter(Boolean)
    .join(', ')
}

function buildGenerationPrompt(input: StoreContentInput) {
  return [
    'You generate factual Japanese store content for a dining venue record.',
    'Return JSON only with shape: {"descript_ja": string, "summary_ja": string}.',
    'Rules:',
    '- descript_ja: 2 to 4 sentences, factual, concise, no hype, no unsupported claims.',
    '- summary_ja: 1 to 2 sentences, shorter than descript_ja, listing friendly.',
    '- Use only the provided data.',
    '',
    `Store JSON: ${JSON.stringify(input.store)}`,
    `Menu groups JSON: ${JSON.stringify(input.menu_groups)}`,
    `Representative menus JSON: ${JSON.stringify(input.representative_menus)}`,
    `Ratings JSON: ${JSON.stringify(input.ratings)}`,
    `Payments JSON: ${JSON.stringify(input.payments)}`,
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

function buildAddressTranslationPrompt(address: StoreAddressJa) {
  return [
    'Translate the following Japanese address into English and Korean.',
    'Return JSON only with shape: {"en": string, "ko": string}.',
    'Do not invent missing parts. Keep postal code and country code when present.',
    `source: ${stringifyAddress(address)}`,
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

  async translateAddress(address: StoreAddressJa): Promise<{ en: string; ja: StoreAddressJa; ko: string }> {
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

    const payload = parseJsonObject<TranslationResponse>(response)
    return {
      en: cleanText(payload.en),
      ja: address,
      ko: cleanText(payload.ko),
    }
  }
}

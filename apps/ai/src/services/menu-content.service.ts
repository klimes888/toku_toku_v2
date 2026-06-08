import { TranslationService } from '@repo/ai'
import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import {
  buildCompactMenuGroupRewritePayload,
  buildCompactMenuRewritePayload,
} from './preprocess.service'
import type { MenuGroupRewriteInput, MenuRewriteInput, RewrittenLocalizedField } from '../types/menu-content.types'

type RewriteResponse = {
  rewritten_ja?: string
}

type BatchRewriteInputItem = {
  id: string
  source: string
  payload: Record<string, unknown>
}

type BatchRewriteResponse = {
  items?: Array<{
    id?: string
    rewritten_ja?: string
  }>
}

type BatchTranslationResponse = {
  items?: Array<{
    en?: string
    id?: string
    ko?: string
  }>
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

function blankField(sourceText: string): RewrittenLocalizedField {
  const source = cleanText(sourceText)
  return {
    en: '',
    ja: '',
    ko: '',
    source_ja: source,
  }
}

function buildMenuFieldRewritePrompt(args: {
  field: 'title' | 'description'
  input: MenuRewriteInput
  sourceText: string
}) {
  const compact = buildCompactMenuRewritePayload(args.input)
  const titleSpecificRules =
    args.field === 'title'
      ? [
          '- For titles, a light menu-board charm is allowed if it stays compact and natural.',
          '- Prefer appetizing, native-feeling wording over dry literal normalization.',
          '- Texture or sensory wording such as crispy, sizzling, fluffy, or tender may be used only when already implied by the source.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
        ]

  return [
    `Rewrite the following Japanese menu ${args.field} into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the meaning faithful and menu-appropriate.',
    '- Do not add marketing language, hype, or unsupported claims.',
    '- Preserve dish identity, ingredients, counts, and cooking methods when present.',
    '- If type(i) is provided, treat the text as informational menu content rather than a dish label.',
    '- If the source is a title, keep it short like structured menu data.',
    '- If the source is a description, normalize broken phrasing into compact natural Japanese.',
    '- Compact payload schema: m=[title_ja, description_ja, group_name_ja, price_text, type(f|d|p|i)]',
    ...titleSpecificRules,
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
    `Field: ${args.field}`,
    `Source: ${args.sourceText}`,
  ].join('\n')
}

function buildBatchMenuFieldRewritePrompt(args: {
  field: 'title' | 'description'
  items: BatchRewriteInputItem[]
}) {
  const titleSpecificRules =
    args.field === 'title'
      ? [
          '- For titles, a light menu-board charm is allowed if it stays compact and natural.',
          '- Prefer appetizing, native-feeling wording over dry literal normalization.',
          '- Texture or sensory wording such as crispy, sizzling, fluffy, or tender may be used only when already implied by the source.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
        ]

  return [
    `Rewrite the following Japanese menu ${args.field} values into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"items":[{"id": string, "rewritten_ja": string}]}.',
    'Rules:',
    '- Keep meaning faithful and menu-appropriate.',
    '- Do not add marketing language, hype, or unsupported claims.',
    '- Preserve dish identity, ingredients, counts, and methods when present.',
    '- If type(i) is provided, treat the text as informational menu content rather than a dish label.',
    '- If source is a title, keep it short like structured menu data.',
    '- If source is a description, normalize broken phrasing into compact natural Japanese.',
    ...titleSpecificRules,
    '',
    `Field: ${args.field}`,
    `Items JSON: ${JSON.stringify(args.items)}`,
  ].join('\n')
}

function buildMenuGroupFieldRewritePrompt(args: {
  field: 'name' | 'description'
  input: MenuGroupRewriteInput
  sourceText: string
}) {
  const compact = buildCompactMenuGroupRewritePayload(args.input)
  const nameSpecificRules =
    args.field === 'name'
      ? [
          '- For group names, a light menu-board charm is allowed if it remains short and category-like.',
          '- Clean awkward wording, but keep the category recognizable at a glance.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
        ]

  return [
    `Rewrite the following Japanese menu group ${args.field} into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the meaning faithful and menu-appropriate.',
    '- Do not add hype, emotional phrasing, or unsupported details.',
    '- If the source is a group name, keep it short and structurally clean.',
    '- If decorative symbols exist, remove them unless required for meaning.',
    '- Compact payload schema: g=[name_ja, description_ja]',
    ...nameSpecificRules,
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
    `Field: ${args.field}`,
    `Source: ${args.sourceText}`,
  ].join('\n')
}

function buildBatchMenuGroupFieldRewritePrompt(args: {
  field: 'name' | 'description'
  items: BatchRewriteInputItem[]
}) {
  const nameSpecificRules =
    args.field === 'name'
      ? [
          '- For group names, a light menu-board charm is allowed if it remains short and category-like.',
          '- Clean awkward wording, but keep the category recognizable at a glance.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
        ]

  return [
    `Rewrite the following Japanese menu group ${args.field} values into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"items":[{"id": string, "rewritten_ja": string}]}.',
    'Rules:',
    '- Keep meaning faithful and menu-appropriate.',
    '- Do not add hype, emotional phrasing, or unsupported details.',
    '- If source is a group name, keep it short and structurally clean.',
    '- If decorative symbols exist, remove them unless required for meaning.',
    ...nameSpecificRules,
    '',
    `Field: ${args.field}`,
    `Items JSON: ${JSON.stringify(args.items)}`,
  ].join('\n')
}

export class MenuContentService {
  private readonly translator: TranslationService

  constructor(
    private readonly client: LLMClient,
    private readonly rewriteModel: string,
    private readonly translationModel: string,
  ) {
    this.translator = new TranslationService({
      client,
      model: translationModel,
    })
  }

  private async rewrite(prompt: string, sourceText: string) {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise Japanese menu editor. Output JSON only.',
          role: 'system',
        },
        {
          content: prompt,
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      ...(supportsCustomTemperature(this.rewriteModel) ? { temperature: 0.1 } : {}),
    })

    const payload = parseJsonObject<RewriteResponse>(response)
    return cleanText(payload.rewritten_ja) || cleanText(sourceText)
  }

  private async rewriteBatch(args: {
    fallbackSourceById: Map<string, string>
    prompt: string
  }): Promise<Map<string, string>> {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise Japanese menu editor. Output JSON only.',
          role: 'system',
        },
        {
          content: args.prompt,
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      ...(supportsCustomTemperature(this.rewriteModel) ? { temperature: 0.1 } : {}),
    })

    const payload = parseJsonObject<BatchRewriteResponse>(response)
    const rewrittenById = new Map<string, string>()

    for (const item of payload.items ?? []) {
      const id = cleanText(item.id)
      if (!id) continue
      const source = cleanText(args.fallbackSourceById.get(id))
      const rewritten = cleanText(item.rewritten_ja) || source
      rewrittenById.set(id, rewritten)
    }

    for (const [id, source] of args.fallbackSourceById.entries()) {
      if (!rewrittenById.has(id)) {
        rewrittenById.set(id, cleanText(source))
      }
    }

    return rewrittenById
  }

  private async translateRewrittenText(args: {
    kind: 'label' | 'description'
    sourceText: string
  }): Promise<RewrittenLocalizedField> {
    const source = cleanText(args.sourceText)
    if (!source) {
      return blankField('')
    }

    const translations = await this.translator.translateText({
      kind: args.kind,
      promptProfile: 'factual-menu',
      sourceLocale: 'ja',
      targetLocales: ['en', 'ko'],
      text: source,
    })

    return {
      en: cleanText(translations.en),
      ja: source,
      ko: cleanText(translations.ko),
      source_ja: source,
    }
  }

  private async translateBatchRewrittenText(args: {
    items: Array<{ id: string; sourceText: string }>
    kind: 'label' | 'description'
  }): Promise<Map<string, Pick<RewrittenLocalizedField, 'en' | 'ko'>>> {
    const normalizedItems = args.items
      .map((item) => ({
        id: cleanText(item.id),
        sourceText: cleanText(item.sourceText),
      }))
      .filter((item) => item.id && item.sourceText)

    if (normalizedItems.length === 0) {
      return new Map()
    }

    const style =
      args.kind === 'label'
        ? '- Keep label-like outputs compact and menu-board friendly.'
        : '- Keep description outputs factual and concise.'

    const prompt = [
      'Translate Japanese menu text items into English and Korean.',
      'Return JSON only with shape: {"items":[{"id": string, "en": string, "ko": string}]}.',
      'Rules:',
      '- Preserve meaning faithfully. Do not add unsupported claims or ingredients.',
      style,
      `Items JSON: ${JSON.stringify(normalizedItems)}`,
    ].join('\n')

    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise culinary translator. Output JSON only.',
          role: 'system',
        },
        {
          content: prompt,
          role: 'user',
        },
      ],
      model: this.translationModel,
      ...(supportsCustomTemperature(this.translationModel) ? { temperature: 0.1 } : {}),
    })

    const payload = parseJsonObject<BatchTranslationResponse>(response)
    const translatedById = new Map<string, Pick<RewrittenLocalizedField, 'en' | 'ko'>>()

    for (const item of payload.items ?? []) {
      const id = cleanText(item.id)
      if (!id) continue
      translatedById.set(id, {
        en: cleanText(item.en),
        ko: cleanText(item.ko),
      })
    }

    for (const item of normalizedItems) {
      if (!translatedById.has(item.id)) {
        translatedById.set(item.id, { en: '', ko: '' })
      }
    }

    return translatedById
  }

  async rewriteAndTranslateMenuField(args: {
    field: 'title' | 'description'
    input: MenuRewriteInput
    sourceText: string
  }): Promise<RewrittenLocalizedField> {
    const source = cleanText(args.sourceText)
    if (!source) {
      return blankField(source)
    }

    const rewrittenJa = await this.rewrite(buildMenuFieldRewritePrompt(args), source)
    const translated = await this.translateRewrittenText({
      kind: args.field === 'title' ? 'label' : 'description',
      sourceText: rewrittenJa,
    })

    return {
      ...translated,
      source_ja: source,
    }
  }

  async rewriteAndTranslateMenuGroupField(args: {
    field: 'name' | 'description'
    input: MenuGroupRewriteInput
    sourceText: string
  }): Promise<RewrittenLocalizedField> {
    const source = cleanText(args.sourceText)
    if (!source) {
      return blankField(source)
    }

    const rewrittenJa = await this.rewrite(buildMenuGroupFieldRewritePrompt(args), source)
    const translated = await this.translateRewrittenText({
      kind: args.field === 'name' ? 'label' : 'description',
      sourceText: rewrittenJa,
    })

    return {
      ...translated,
      source_ja: source,
    }
  }

  async rewriteAndTranslateMenuFieldsBatch(args: {
    field: 'title' | 'description'
    items: Array<{
      id: string
      input: MenuRewriteInput
      sourceText: string
    }>
  }): Promise<Map<string, RewrittenLocalizedField>> {
    const normalized = args.items
      .map((item) => ({
        id: cleanText(item.id),
        sourceText: cleanText(item.sourceText),
        payload: buildCompactMenuRewritePayload(item.input) as Record<string, unknown>,
      }))
      .filter((item) => item.id && item.sourceText)

    if (normalized.length === 0) {
      return new Map()
    }

    const fallbackSourceById = new Map(normalized.map((item) => [item.id, item.sourceText]))
    const rewrittenById = await this.rewriteBatch({
      fallbackSourceById,
      prompt: buildBatchMenuFieldRewritePrompt({
        field: args.field,
        items: normalized.map((item) => ({
          id: item.id,
          payload: item.payload,
          source: item.sourceText,
        })),
      }),
    })

    const translatedById = await this.translateBatchRewrittenText({
      items: Array.from(rewrittenById.entries()).map(([id, sourceText]) => ({ id, sourceText })),
      kind: args.field === 'title' ? 'label' : 'description',
    })

    const output = new Map<string, RewrittenLocalizedField>()
    for (const [id, source] of fallbackSourceById.entries()) {
      const rewritten = cleanText(rewrittenById.get(id))
      const translated = translatedById.get(id)
      output.set(id, {
        en: cleanText(translated?.en),
        ja: rewritten,
        ko: cleanText(translated?.ko),
        source_ja: cleanText(source),
      })
    }
    return output
  }

  async rewriteAndTranslateMenuGroupFieldsBatch(args: {
    field: 'description' | 'name'
    items: Array<{
      id: string
      input: MenuGroupRewriteInput
      sourceText: string
    }>
  }): Promise<Map<string, RewrittenLocalizedField>> {
    const normalized = args.items
      .map((item) => ({
        id: cleanText(item.id),
        sourceText: cleanText(item.sourceText),
        payload: buildCompactMenuGroupRewritePayload(item.input) as Record<string, unknown>,
      }))
      .filter((item) => item.id && item.sourceText)

    if (normalized.length === 0) {
      return new Map()
    }

    const fallbackSourceById = new Map(normalized.map((item) => [item.id, item.sourceText]))
    const rewrittenById = await this.rewriteBatch({
      fallbackSourceById,
      prompt: buildBatchMenuGroupFieldRewritePrompt({
        field: args.field,
        items: normalized.map((item) => ({
          id: item.id,
          payload: item.payload,
          source: item.sourceText,
        })),
      }),
    })

    const translatedById = await this.translateBatchRewrittenText({
      items: Array.from(rewrittenById.entries()).map(([id, sourceText]) => ({ id, sourceText })),
      kind: args.field === 'name' ? 'label' : 'description',
    })

    const output = new Map<string, RewrittenLocalizedField>()
    for (const [id, source] of fallbackSourceById.entries()) {
      const rewritten = cleanText(rewrittenById.get(id))
      const translated = translatedById.get(id)
      output.set(id, {
        en: cleanText(translated?.en),
        ja: rewritten,
        ko: cleanText(translated?.ko),
        source_ja: cleanText(source),
      })
    }
    return output
  }
}

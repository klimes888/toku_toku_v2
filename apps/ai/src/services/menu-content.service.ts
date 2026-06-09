import { TranslationService } from '@repo/ai'
import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import {
  buildCompactMenuGroupRewritePayload,
  buildCompactMenuRewritePayload,
  buildCompactMenuCategorizationPayload,
  buildCompactCategoryIndex,
  normalizeCategorySelection,
} from './preprocess.service'
import type { CategoryCandidate } from '../types/categorization.types'
import type {
  MenuContentBatchGroupInput,
  MenuContentBatchMenuInput,
  MenuContentMeta,
  MenuContentMenuCategoryItem,
  MenuContentUnifiedBatchGroupInput,
  MenuContentUnifiedBatchMenuInput,
  MenuContentUnifiedBatchOutput,
  MenuGroupRewriteInput,
  MenuGroupOutputItem,
  MenuRewriteInput,
  MenuOutputItem,
  RewrittenLocalizedField,
} from '../types/menu-content.types'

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

type BatchMenuGroupOutput = {
  description?: {
    en?: string
    ja?: string
    ko?: string
    source_ja?: string
  }
  key?: string
  name?: {
    en?: string
    ja?: string
    ko?: string
    source_ja?: string
  }
  order?: number | null
  slug?: string | null
}

type BatchMenuOutput = {
  currency?: string | null
  description?: {
    en?: string
    ja?: string
    ko?: string
    source_ja?: string
  }
  description_has_price?: boolean | null
  group_key?: string | null
  is_signature?: boolean | null
  key?: string
  order?: number | null
  price_amount?: number | null
  price_amount_from_text?: number | null
  price_amount_reasoning?: string | null
  price_in_description?: boolean | null
  price_in_title?: boolean | null
  price_note?: string | null
  price_text?: string | null
  thumbnail_url?: string | null
  title?: {
    en?: string
    ja?: string
    ko?: string
    source_ja?: string
  }
  title_has_price?: boolean | null
  type?: 'food' | 'party' | 'drink' | 'info'
}

type BatchMenuContentResponse = {
  menu_groups?: BatchMenuGroupOutput[]
  menus?: BatchMenuOutput[]
}

type UnifiedBatchMenuCategoryOutput = {
  categories?: Array<number | string>
  confidence?: number | null
  menu_key?: string
  menu_kind?: 'food' | 'drink' | 'unknown'
  reasoning_summary?: string | null
}

type UnifiedBatchResponse = {
  menu_categories?: UnifiedBatchMenuCategoryOutput[]
  menu_groups?: BatchMenuGroupOutput[]
  menus?: BatchMenuOutput[]
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

function safeParseJsonObject<T>(value: string): {
  parsed: T | null
  parseError: string | null
  validJson: boolean
} {
  try {
    return {
      parseError: null,
      parsed: parseJsonObject<T>(value),
      validJson: true,
    }
  } catch (error) {
    return {
      parseError: error instanceof Error ? error.message : String(error),
      parsed: null,
      validJson: false,
    }
  }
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
          '- The rewritten title must not be the same as the source wording; it should read as a deliberate rewrite.',
          '- Prefer appetizing, native-feeling wording over dry literal normalization.',
          '- If title_is_price_only is 1, never keep the price string as the title; infer the actual menu name from the description and group context, and move the price to price_amount when possible.',
          '- When the title is price-only and the description is a list of menu items, use the listed items as the basis for the title rewrite instead of the price text.',
          '- Texture or sensory wording such as crispy, sizzling, fluffy, or tender may be used only when already implied by the source.',
          '- Decorative symbols may be used sparingly when they improve the look, but do not preserve the source symbols mechanically.',
          '- Line breaks may be used when they improve readability or visual rhythm.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
          '- The rewritten description must not copy the source wording verbatim; rephrase it into cleaner Japanese.',
          '- If the source is a bullet list or fragment list, preserve every distinct item and reflow it into clean Japanese with line breaks or tidy bullets when that improves readability.',
          '- When the source contains multiple menu items, do not collapse them into a vague summary; keep the listed items recognizable.',
          '- If the source description is too sparse to rewrite faithfully, return an empty rewritten_ja instead of inventing a description.',
          '- Decorative symbols may be used sparingly when they improve readability, but do not keep the source punctuation unchanged by default.',
          '- Line breaks may be used when they improve readability or menu-board rhythm.',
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
    '- The rewritten text must be a rewrite, not a copy cleanup; do not keep the source wording as-is.',
    '- If title_is_price_only is 1, the title must be inferred from the description and group context rather than echoing the price string.',
    '- If the source description is a list, use line breaks or tidy bullets to keep each item readable and distinct.',
    '- Decorative symbols may be used sparingly when helpful, but do not preserve source punctuation mechanically.',
    '- Line breaks are allowed when they improve readability or menu-board rhythm.',
    '- Compact payload schema: m=[title_ja, description_ja, group_name_ja, price_text, title_is_price_only(0|1), type(f|d|p|i)]',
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
          '- The rewritten title must not be the same as the source wording; it should read as a deliberate rewrite.',
          '- Prefer appetizing, native-feeling wording over dry literal normalization.',
          '- If title_is_price_only is 1, never keep the price string as the title; infer the actual menu name from the description and group context, and move the price to price_amount when possible.',
          '- When the title is price-only and the description is a list of menu items, use the listed items as the basis for the title rewrite instead of the price text.',
          '- Texture or sensory wording such as crispy, sizzling, fluffy, or tender may be used only when already implied by the source.',
          '- Decorative symbols may be used sparingly when they improve the look, but do not preserve the source symbols mechanically.',
          '- Line breaks may be used when they improve readability or visual rhythm.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
          '- The rewritten description must not copy the source wording verbatim; rephrase it into cleaner Japanese.',
          '- If the source is a bullet list or fragment list, preserve every distinct item and reflow it into clean Japanese with line breaks or tidy bullets when that improves readability.',
          '- When the source contains multiple menu items, do not collapse them into a vague summary; keep the listed items recognizable.',
          '- If the source description is too sparse to rewrite faithfully, return an empty rewritten_ja instead of inventing a description.',
          '- Decorative symbols may be used sparingly when they improve readability, but do not keep the source punctuation unchanged by default.',
          '- Line breaks may be used when they improve readability or menu-board rhythm.',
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
    '- The rewritten text must be a rewrite, not a copy cleanup; do not keep the source wording as-is.',
    '- If title_is_price_only is 1, the title must be inferred from the description and group context rather than echoing the price string.',
    '- If the source description is a list, use line breaks or tidy bullets to keep each item readable and distinct.',
    '- Decorative symbols may be used sparingly when helpful, but do not preserve source punctuation mechanically.',
    '- Line breaks are allowed when they improve readability or menu-board rhythm.',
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
          '- The rewritten name must not be the same as the source wording; it should read as a deliberate rewrite.',
          '- Decorative symbols may be used sparingly when they improve the look, but do not preserve the source symbols mechanically.',
          '- Line breaks may be used if they improve visual balance, but keep the name compact.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
          '- The rewritten description must not copy the source wording verbatim; rephrase it into cleaner Japanese.',
          '- If the source description is too sparse to rewrite faithfully, return an empty rewritten_ja instead of inventing a description.',
          '- Decorative symbols may be used sparingly when they improve readability, but do not keep the source punctuation unchanged by default.',
          '- Line breaks may be used when they improve readability or menu-board rhythm.',
        ]

  return [
    `Rewrite the following Japanese menu group ${args.field} into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the meaning faithful and menu-appropriate.',
    '- Do not add hype, emotional phrasing, or unsupported details.',
    '- If the source is a group name, keep it short and structurally clean.',
    '- The rewritten text must be a rewrite, not a copy cleanup; do not keep the source wording as-is.',
    '- Decorative symbols may be used sparingly when helpful, but do not preserve source punctuation mechanically.',
    '- Line breaks are allowed when they improve readability or menu-board rhythm.',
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
          '- If the source description is too sparse to rewrite faithfully, return an empty rewritten_ja instead of inventing a description.',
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

function buildMenuContentBatchPrompt(args: {
  groups: MenuContentBatchGroupInput[]
  menus: MenuContentBatchMenuInput[]
}) {
  return [
    'You rewrite and translate Japanese menu groups and menu items for a restaurant menu system.',
    'Return strict JSON only with shape: {"menu_groups":[...], "menus":[...]}.',
    'Do not add extra keys.',
    'If a field is too sparse to rewrite faithfully, return an empty string for that localized field instead of inventing content.',
    'Keep all output factual, compact, and menu-board appropriate.',
    'For titles and group names, a short natural menu-board style is allowed, but the output must still be a rewrite rather than a direct copy.',
    'For descriptions, keep wording factual and compact, and rewrite the source into a cleaner Japanese line.',
    'Decorative symbols may be used sparingly when they improve readability or style, but do not preserve source punctuation mechanically.',
    'Line breaks are allowed and encouraged when they improve readability or menu-board rhythm.',
    'For menu_groups items, output: key, order, slug, name{ja,en,ko,source_ja}, description{ja,en,ko,source_ja}.',
    'For menus items, output: key, order, group_key, type, is_signature, currency, price_text, price_note, price_amount, price_amount_from_text, price_amount_reasoning, price_in_title, price_in_description, title_has_price, description_has_price, title{ja,en,ko,source_ja}, description{ja,en,ko,source_ja}, thumbnail_url.',
    'If a field is unknown, keep it null, empty, or omitted only when the same top-level keys remain; never add new keys.',
    'If title or description contains a price expression, detect it and move the numeric amount into price_amount when possible.',
    'Remove the price expression from title/description in the rewritten text.',
    'If price is present but cannot be confidently normalized, preserve price_amount from the input if present.',
    'If source type is info, keep it informational and do not turn it into a dish label.',
    'Output localized fields with keys: {"ja": string, "en": string, "ko": string, "source_ja": string}.',
    'Use source_ja for the original Japanese source text after cleanup.',
    'For menu items, do not change the semantic type unless the source is clearly informational; keep the provided type otherwise.',
    '',
    `menu_groups JSON: ${JSON.stringify(args.groups)}`,
    `menus JSON: ${JSON.stringify(args.menus)}`,
  ].join('\n')
}

type UnifiedCompactGroupItem = [
  'g',
  string,
  number | null,
  string | null,
  string,
  string,
]

type UnifiedCompactMenuItem = [
  'm',
  string,
  number,
  string | null,
  string,
  string,
  string,
  string,
  'f' | 'p' | 'd' | 'i',
  0 | 1,
  0 | 1,
  string | null,
]

function buildUnifiedMenuContentBatchPrompt(args: {
  drinkCategoryIndex: string | null
  foodCategoryIndex: string | null
  items: Array<UnifiedCompactGroupItem | UnifiedCompactMenuItem>
}) {
  const candidateSections = [
    args.foodCategoryIndex ? `Food candidates:\n${args.foodCategoryIndex}` : null,
    args.drinkCategoryIndex ? `Drink candidates:\n${args.drinkCategoryIndex}` : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join('\n')

  return [
    'You rewrite Japanese menu groups and menu items, translate them to English and Korean, and classify menu items into categories in one pass.',
    'Return strict JSON only with shape: {"menu_groups":[...], "menus":[...], "menu_categories":[...]}.',
    'Do not add extra keys.',
    'For sparse source fields, return an empty string instead of inventing content.',
    'Keep output factual, compact, and menu-board appropriate.',
    'If a menu title is price-only, never keep the price string as the title; infer the actual menu name from the description and group context, and move the numeric amount into price_amount when possible.',
    'If a menu description is a bullet list or fragment list, preserve every distinct item and reflow it into readable Japanese with line breaks or tidy bullets when that improves clarity.',
    'For menu groups, output key, order, slug, name{ja,en,ko,source_ja}, description{ja,en,ko,source_ja}.',
    'For menus, output key, order, group_key, type, is_signature, currency, price_text, price_note, title_is_price_only, title{ja,en,ko,source_ja}, description{ja,en,ko,source_ja}, thumbnail_url.',
    'For menu categories, output menu_key, menu_kind, categories, confidence, reasoning_summary.',
    'Menu categories must use category indexes from the candidate lists, not slug strings.',
    'If a menu item cannot be categorized confidently, return an empty categories array.',
    'Use the source item data directly. Do not infer missing fields that are not supported.',
    'If type is info, keep the menu informational.',
    'Compact input schema: items=[[kind(g|m), ...], ...]',
    '',
    `Items JSON: ${JSON.stringify(args.items)}`,
    candidateSections,
  ].join('\n')
}

export class MenuContentService {
  private readonly translator: TranslationService
  private llmRequests = 0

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

  getLlmRequestCount() {
    return this.llmRequests
  }

  private async createChatCompletion(args: Parameters<LLMClient['createChatCompletion']>[0]) {
    this.llmRequests += 1
    return this.client.createChatCompletion(args)
  }

  private async rewrite(
    prompt: string,
    sourceText: string,
    allowBlankOutput = false,
  ) {
    const response = await this.createChatCompletion({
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
    const rewritten = cleanText(payload.rewritten_ja)
    if (rewritten) return rewritten
    return allowBlankOutput ? '' : cleanText(sourceText)
  }

  private async rewriteBatch(args: {
    fallbackSourceById: Map<string, string>
    prompt: string
    allowBlankOutput?: boolean
  }): Promise<Map<string, string>> {
    const response = await this.createChatCompletion({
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
      const rewritten = cleanText(item.rewritten_ja)
      const finalValue =
        rewritten || (args.allowBlankOutput ? '' : source)
      rewrittenById.set(id, finalValue)
    }

    for (const [id, source] of args.fallbackSourceById.entries()) {
      if (!rewrittenById.has(id)) {
        rewrittenById.set(id, args.allowBlankOutput ? '' : cleanText(source))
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

    const response = await this.createChatCompletion({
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

    const allowBlankOutput = args.field === 'description'
    const rewrittenJa = await this.rewrite(
      buildMenuFieldRewritePrompt(args),
      source,
      allowBlankOutput,
    )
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

    const allowBlankOutput = args.field === 'description'
    const rewrittenJa = await this.rewrite(
      buildMenuGroupFieldRewritePrompt(args),
      source,
      allowBlankOutput,
    )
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
      allowBlankOutput: args.field === 'description',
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
      allowBlankOutput: args.field === 'description',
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

  async rewriteAndTranslateMenuContentBatch(args: {
    groups: MenuContentBatchGroupInput[]
    menus: MenuContentBatchMenuInput[]
  }): Promise<{
    menu_groups: BatchMenuGroupOutput[]
    menus: BatchMenuOutput[]
    raw_response: string | null
    valid_json: boolean
  }> {
    const groupInputs = args.groups.filter(
      (item) => item.name_ja || item.description_ja,
    )
    const menuInputs = args.menus.filter(
      (item) => item.title_ja || item.description_ja || item.price_text,
    )

    if (groupInputs.length === 0 && menuInputs.length === 0) {
      return {
        menu_groups: [],
        menus: [],
        raw_response: null,
        valid_json: true,
      }
    }

    const response = await this.createChatCompletion({
      messages: [
        {
          content:
            'You are a precise Japanese menu editor and translator. Output strict JSON only.',
          role: 'system',
        },
        {
          content: buildMenuContentBatchPrompt({
            groups: groupInputs,
            menus: menuInputs,
          }),
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      ...(supportsCustomTemperature(this.rewriteModel) ? { temperature: 0.1 } : {}),
    })

    const parsed = safeParseJsonObject<BatchMenuContentResponse>(response)
    const groupByKey = new Map<string, BatchMenuGroupOutput>()
    const menuByKey = new Map<string, BatchMenuOutput>()

    if (parsed.parsed) {
      for (const item of parsed.parsed.menu_groups ?? []) {
        const key = cleanText(item.key)
        if (!key) continue
        groupByKey.set(key, {
          description: {
            en: cleanText(item.description?.en),
            ja: cleanText(item.description?.ja),
            ko: cleanText(item.description?.ko),
            source_ja: cleanText(item.description?.source_ja),
          },
          key,
          name: {
            en: cleanText(item.name?.en),
            ja: cleanText(item.name?.ja),
            ko: cleanText(item.name?.ko),
            source_ja: cleanText(item.name?.source_ja),
          },
          order: typeof item.order === 'number' ? item.order : null,
          slug: cleanText(item.slug),
        })
      }

      for (const item of parsed.parsed.menus ?? []) {
        const key = cleanText(item.key)
        if (!key) continue
        menuByKey.set(key, {
          currency: cleanText(item.currency),
          description: {
            en: cleanText(item.description?.en),
            ja: cleanText(item.description?.ja),
            ko: cleanText(item.description?.ko),
            source_ja: cleanText(item.description?.source_ja),
          },
          description_has_price: item.description_has_price === true,
          group_key: cleanText(item.group_key),
          is_signature: item.is_signature === true,
          key,
          order: typeof item.order === 'number' ? item.order : 0,
          price_amount:
            typeof item.price_amount === 'number' ? item.price_amount : null,
          price_amount_from_text:
            typeof item.price_amount_from_text === 'number'
              ? item.price_amount_from_text
              : null,
          price_amount_reasoning: cleanText(item.price_amount_reasoning),
          price_in_description: item.price_in_description === true,
          price_in_title: item.price_in_title === true,
          price_note: cleanText(item.price_note),
          price_text: cleanText(item.price_text),
          thumbnail_url: cleanText(item.thumbnail_url),
          title: {
            en: cleanText(item.title?.en),
            ja: cleanText(item.title?.ja),
            ko: cleanText(item.title?.ko),
            source_ja: cleanText(item.title?.source_ja),
          },
          title_has_price: item.title_has_price === true,
          type:
            item.type === 'food' ||
            item.type === 'party' ||
            item.type === 'drink' ||
            item.type === 'info'
              ? item.type
              : 'food',
        })
      }
    }

    const normalizedGroups = groupInputs.map((group) => {
      const existing = groupByKey.get(group.key)
      return (
        existing ?? {
          description: {
            en: '',
            ja: '',
            ko: '',
            source_ja: group.description_ja,
          },
          key: group.key,
          name: {
            en: '',
            ja: '',
            ko: '',
            source_ja: group.name_ja,
          },
          order: group.order ?? null,
          slug: group.slug ?? null,
        }
      )
    })

    const normalizedMenus = menuInputs.map((menu) => {
      const existing = menuByKey.get(menu.key)
      return (
        existing ?? {
          currency: menu.currency ?? 'JPY',
          description: {
            en: '',
            ja: '',
            ko: '',
            source_ja: menu.description_ja,
          },
          description_has_price: false,
          group_key: menu.group_key ?? null,
          is_signature: Boolean(menu.is_signature),
          key: menu.key,
          order: menu.order ?? 0,
          price_amount:
            typeof menu.price_amount === 'number' ? menu.price_amount : null,
          price_amount_from_text:
            typeof menu.price_amount === 'number' ? menu.price_amount : null,
          price_amount_reasoning: null,
          price_in_description: false,
          price_in_title: false,
          price_note: menu.price_note ?? null,
          price_text: menu.price_text ?? null,
          thumbnail_url: menu.thumbnail_url ?? null,
          title: {
            en: '',
            ja: '',
            ko: '',
            source_ja: menu.title_ja,
          },
          title_has_price: false,
          type: menu.type,
        }
      )
    })

    return {
      menu_groups: normalizedGroups,
      menus: normalizedMenus,
      raw_response: parsed.validJson ? null : response,
      valid_json: parsed.validJson,
    }
  }

  async rewriteTranslateCategorizeMenuContentBatch(args: {
    drinkCategories: CategoryCandidate[]
    groups: MenuContentUnifiedBatchGroupInput[]
    menus: MenuContentUnifiedBatchMenuInput[]
    foodCategories: CategoryCandidate[]
  }): Promise<MenuContentUnifiedBatchOutput> {
    const groupInputs = args.groups.filter(
      (item) => item.name_ja || item.description_ja,
    )
    const menuInputs = args.menus.filter(
      (item) => item.title_ja || item.description_ja || item.price_text,
    )

    if (groupInputs.length === 0 && menuInputs.length === 0) {
      return {
        menu_categories: [],
        menu_groups: [],
        menus: [],
        raw_response: null,
        valid_json: true,
      }
    }

    const groupByKey = new Map(
      groupInputs.map((group) => [group.key, group]),
    )
    const menuGroupsForPool = groupInputs.map((group) => ({
      description: { ja: group.description_ja },
      key: group.key,
      name: { ja: group.name_ja },
      order: group.order ?? null,
      slug: group.slug ?? null,
    }))
    const menusForPool = menuInputs.map((menu) => ({
      currency: menu.currency ?? null,
      description: { ja: menu.description_ja },
      group_key: menu.group_key ?? null,
      is_signature: menu.is_signature ?? null,
      key: menu.key,
      order: menu.order,
      price_text: menu.price_text,
      title: { ja: menu.title_ja },
      type: menu.type,
    }))

    const menuPool = buildCompactMenuCategorizationPayload({
      menuGroups: menuGroupsForPool,
      menus: menusForPool,
    })
    const foodCategoryIndex = menuPool.needsFoodPool
      ? buildCompactCategoryIndex(args.foodCategories)
      : null
    const drinkCategoryIndex = menuPool.needsDrinkPool
      ? buildCompactCategoryIndex(args.drinkCategories)
      : null

    const compactItems: Array<UnifiedCompactGroupItem | UnifiedCompactMenuItem> =
      [
        ...groupInputs.map(
          (group): UnifiedCompactGroupItem => [
            'g',
            group.key,
            group.order ?? null,
            group.slug ?? null,
            group.name_ja,
            group.description_ja,
          ],
        ),
        ...menuInputs.map(
          (menu): UnifiedCompactMenuItem => [
            'm',
            menu.key,
            menu.order,
            menu.group_key ?? null,
            groupByKey.get(menu.group_key ?? '')?.name_ja ?? '',
            menu.title_ja,
            menu.description_ja,
            menu.price_text,
            menu.type === 'party'
              ? 'p'
              : menu.type === 'drink'
                ? 'd'
                : menu.type === 'info'
                  ? 'i'
                  : 'f',
            menu.is_signature ? 1 : 0,
            menu.title_is_price_only ? 1 : 0,
            menu.currency ?? null,
          ],
        ),
      ]

    const response = await this.createChatCompletion({
      messages: [
        {
          content:
            'You are a precise Japanese menu editor and taxonomy linker. Output strict JSON only.',
          role: 'system',
        },
        {
          content: buildUnifiedMenuContentBatchPrompt({
            drinkCategoryIndex: drinkCategoryIndex?.lines ?? null,
            foodCategoryIndex: foodCategoryIndex?.lines ?? null,
            items: compactItems,
          }),
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      ...(supportsCustomTemperature(this.rewriteModel) ? { temperature: 0.1 } : {}),
    })

    const parsed = safeParseJsonObject<UnifiedBatchResponse>(response)
    const groupByOutputKey = new Map<string, BatchMenuGroupOutput>()
    const menuByOutputKey = new Map<string, BatchMenuOutput>()
    const menuCategoryByKey = new Map<string, MenuContentMenuCategoryItem>()
    const allowedSlugs = new Set([
      ...args.foodCategories.map((category) => category.slug),
      ...args.drinkCategories.map((category) => category.slug),
    ])

    if (parsed.parsed) {
      for (const item of parsed.parsed.menu_groups ?? []) {
        const key = cleanText(item.key)
        if (!key) continue
        groupByOutputKey.set(key, {
          description: {
            en: cleanText(item.description?.en),
            ja: cleanText(item.description?.ja),
            ko: cleanText(item.description?.ko),
            source_ja: cleanText(item.description?.source_ja),
          },
          key,
          name: {
            en: cleanText(item.name?.en),
            ja: cleanText(item.name?.ja),
            ko: cleanText(item.name?.ko),
            source_ja: cleanText(item.name?.source_ja),
          },
          order: typeof item.order === 'number' ? item.order : null,
          slug: cleanText(item.slug),
        })
      }

      for (const item of parsed.parsed.menus ?? []) {
        const key = cleanText(item.key)
        if (!key) continue
        menuByOutputKey.set(key, {
          currency: cleanText(item.currency),
          description: {
            en: cleanText(item.description?.en),
            ja: cleanText(item.description?.ja),
            ko: cleanText(item.description?.ko),
            source_ja: cleanText(item.description?.source_ja),
          },
          description_has_price: item.description_has_price === true,
          group_key: cleanText(item.group_key),
          is_signature: item.is_signature === true,
          key,
          order: typeof item.order === 'number' ? item.order : 0,
          price_amount:
            typeof item.price_amount === 'number' ? item.price_amount : null,
          price_amount_from_text:
            typeof item.price_amount_from_text === 'number'
              ? item.price_amount_from_text
              : null,
          price_amount_reasoning: cleanText(item.price_amount_reasoning),
          price_in_description: item.price_in_description === true,
          price_in_title: item.price_in_title === true,
          price_note: cleanText(item.price_note),
          price_text: cleanText(item.price_text),
          thumbnail_url: cleanText(item.thumbnail_url),
          title: {
            en: cleanText(item.title?.en),
            ja: cleanText(item.title?.ja),
            ko: cleanText(item.title?.ko),
            source_ja: cleanText(item.title?.source_ja),
          },
          title_has_price: item.title_has_price === true,
          type:
            item.type === 'food' ||
            item.type === 'party' ||
            item.type === 'drink' ||
            item.type === 'info'
              ? item.type
              : 'food',
        })
      }

      const foodIndex = foodCategoryIndex?.slugByIndex ?? new Map<number, string>()
      const drinkIndex = drinkCategoryIndex?.slugByIndex ?? new Map<number, string>()

      for (const item of parsed.parsed.menu_categories ?? []) {
        const key = cleanText(item.menu_key)
        if (!key) continue
        const menuKind =
          item.menu_kind === 'food' ||
          item.menu_kind === 'drink' ||
          item.menu_kind === 'unknown'
            ? item.menu_kind
            : 'unknown'
        const slugByIndex = menuKind === 'drink' ? drinkIndex : foodIndex
        menuCategoryByKey.set(key, {
          categories: normalizeCategorySelection({
            allowedSlugs,
            maxCount: 4,
            slugByIndex,
            value: item.categories ?? [],
          }),
          confidence:
            typeof item.confidence === 'number' ? item.confidence : null,
          menu_key: key,
          menu_kind: menuKind,
          reasoning_summary: cleanText(item.reasoning_summary) || null,
        })
      }
    }

    const normalizedGroups: MenuGroupOutputItem[] = args.groups.map((group) => {
      const existing = groupByOutputKey.get(group.key)
      const descriptionJa = cleanText(existing?.description?.ja) || group.description_ja
      const nameJa = cleanText(existing?.name?.ja) || group.name_ja
      const slug = cleanText(existing?.slug) || group.slug || null
      return {
        description: {
          en: cleanText(existing?.description?.en),
          ja: descriptionJa,
          ko: cleanText(existing?.description?.ko),
          source_ja: cleanText(existing?.description?.source_ja) || descriptionJa,
        },
        key: group.key,
        name: {
          en: cleanText(existing?.name?.en),
          ja: nameJa,
          ko: cleanText(existing?.name?.ko),
          source_ja: cleanText(existing?.name?.source_ja) || nameJa,
        },
        order: typeof existing?.order === 'number' ? existing.order : group.order ?? null,
        slug,
      }
    })

    const normalizedMenus: MenuOutputItem[] = args.menus.map((menu) => {
      const existing = menuByOutputKey.get(menu.key)
      const currency = cleanText(existing?.currency) || menu.currency || 'JPY'
      const descriptionJa = cleanText(existing?.description?.ja) || menu.description_ja
      const groupKey = cleanText(existing?.group_key) || menu.group_key || null
      const priceNote = cleanText(existing?.price_note) || menu.price_note || null
      const priceText = cleanText(existing?.price_text) || menu.price_text || null
      const titleJa = cleanText(existing?.title?.ja) || menu.title_ja
      const thumbnailUrl = cleanText(existing?.thumbnail_url) || menu.thumbnail_url || null
      const outputType =
        existing?.type === 'food' ||
        existing?.type === 'party' ||
        existing?.type === 'drink' ||
        existing?.type === 'info'
          ? existing.type
          : menu.type

      return {
        currency,
        description: {
          en: cleanText(existing?.description?.en),
          ja: descriptionJa,
          ko: cleanText(existing?.description?.ko),
          source_ja: cleanText(existing?.description?.source_ja) || descriptionJa,
        },
        description_has_price: existing?.description_has_price === true,
        group_key: groupKey,
        is_signature: existing?.is_signature === true || Boolean(menu.is_signature),
        key: menu.key,
        order: typeof existing?.order === 'number' ? existing.order : menu.order ?? 0,
        price_amount:
          typeof existing?.price_amount === 'number' ? existing.price_amount : null,
        price_amount_from_text:
          typeof existing?.price_amount_from_text === 'number'
            ? existing.price_amount_from_text
            : null,
        price_amount_reasoning: cleanText(existing?.price_amount_reasoning),
        price_in_description: existing?.price_in_description === true,
        price_in_title: existing?.price_in_title === true,
        price_note: priceNote,
        price_text: priceText,
        source_type: menu.type,
        thumbnail_url: thumbnailUrl,
        title: {
          en: cleanText(existing?.title?.en),
          ja: titleJa,
          ko: cleanText(existing?.title?.ko),
          source_ja: cleanText(existing?.title?.source_ja) || titleJa,
        },
        title_has_price: existing?.title_has_price === true,
        type: outputType,
        type_reasoning: null,
      }
    })

    const normalizedMenuCategories: MenuContentMenuCategoryItem[] = args.menus.map((menu) => {
      const existing = menuCategoryByKey.get(menu.key)
      return {
        categories: existing?.categories ?? [],
        confidence: typeof existing?.confidence === 'number' ? existing.confidence : null,
        menu_key: menu.key,
        menu_kind:
          existing?.menu_kind === 'food' ||
          existing?.menu_kind === 'drink' ||
          existing?.menu_kind === 'unknown'
            ? existing.menu_kind
            : 'unknown',
        reasoning_summary: existing?.reasoning_summary ?? null,
      }
    })

    const requestedGroupKeys = new Set(groupInputs.map((item) => item.key))
    const requestedMenuKeys = new Set(menuInputs.map((item) => item.key))
    const parsedGroupKeys = new Set(
      Array.from(groupByOutputKey.keys()).filter((key) => requestedGroupKeys.has(key)),
    )
    const parsedMenuKeys = new Set(
      Array.from(menuByOutputKey.keys()).filter((key) => requestedMenuKeys.has(key)),
    )
    const parsedCategoryKeys = new Set(
      Array.from(menuCategoryByKey.keys()).filter((key) => requestedMenuKeys.has(key)),
    )
    const validJson =
      parsed.validJson &&
      parsedGroupKeys.size === requestedGroupKeys.size &&
      parsedMenuKeys.size === requestedMenuKeys.size &&
      parsedCategoryKeys.size === requestedMenuKeys.size

    return {
      menu_categories: normalizedMenuCategories,
      menu_groups: normalizedGroups,
      menus: normalizedMenus,
      raw_response: validJson ? null : response,
      parse_error: parsed.parseError,
      valid_json: validJson,
    }
  }
}

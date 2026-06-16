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

type BatchMenuGroupOnlyResponse = {
  items?: Array<BatchMenuGroupOutput & { kind: 'menu_group' }>
}

type BatchMenuItemsOnlyResponse = {
  items?: Array<
    (BatchMenuOutput & { kind: 'menu' }) | UnifiedBatchMenuCategoryOutputItem
  >
}

type UnifiedBatchMenuGroupOutputItem = BatchMenuGroupOutput & {
  kind: 'menu_group'
}

type UnifiedBatchMenuOutputItem = BatchMenuOutput & {
  kind: 'menu'
}

type UnifiedBatchMenuCategoryOutputItem = {
  categories?: Array<number | string>
  kind: 'menu_category'
  menu_key?: string
  menu_kind?: 'food' | 'drink' | 'unknown'
}

type UnifiedBatchResponse = {
  items?: Array<
    | UnifiedBatchMenuGroupOutputItem
    | UnifiedBatchMenuOutputItem
    | UnifiedBatchMenuCategoryOutputItem
  >
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

function serializeError(error: unknown) {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause
    return {
      cause:
        cause instanceof Error
          ? `${cause.name}: ${cause.message}`
          : cause != null
            ? String(cause)
            : null,
      message: error.message,
      name: error.name,
    }
  }

  return {
    cause: null,
    message: String(error),
    name: 'UnknownError',
  }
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

type CompactMenuGroupPromptItem = [string, string, string]

type CompactMenuPromptItem = [
  string,
  string,
  string,
  string,
  'food' | 'party' | 'drink' | 'info',
  0 | 1,
  0 | 1,
]

function buildCompactMenuGroupPromptItems(
  groups: Array<MenuContentUnifiedBatchGroupInput>,
): CompactMenuGroupPromptItem[] {
  return groups
    .map((group): CompactMenuGroupPromptItem => [
      cleanText(group.key),
      cleanText(group.name_ja),
      cleanText(group.description_ja),
    ])
    .filter((group) => group[0] && (group[1] || group[2]))
}

function buildCompactMenuPromptItems(
  menus: Array<MenuContentUnifiedBatchMenuInput>,
): CompactMenuPromptItem[] {
  return menus
    .map((menu): CompactMenuPromptItem => [
      cleanText(menu.key),
      cleanText(menu.title_ja),
      cleanText(menu.description_ja),
      cleanText(menu.price_text),
      menu.type,
      menu.is_signature ? 1 : 0,
      menu.title_is_price_only ? 1 : 0,
    ])
    .filter((menu) => menu[0] && (menu[1] || menu[2] || menu[3]))
}

type CompactMenuGroupRow = [
  'g',
  string,
  string,
  string,
  string,
  string,
  string,
  string,
]

type CompactMenuRow = [
  'm',
  string,
  'food' | 'party' | 'drink' | 'info',
  number | null,
  string | null,
  string,
  string,
  string,
  string,
  string,
  string,
  number[],
]

type CompactMenuGroupResponse = {
  items?: CompactMenuGroupRow[]
}

type CompactMenuItemsResponse = {
  items?: CompactMenuRow[]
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
          '- For titles, rewrite actively into a native menu-board label, not a literal normalized label.',
          '- Prefer user-friendly Korean/English-ready meaning over rigid source order; the Japanese rewrite may substantially reorganize the source when meaning is preserved.',
          '- Add helpful clarifiers such as コース仕立て, 全◯品, 飲み放題付き, 飲み放題なし, 手巻き盛り合わせ only when already supported by the source.',
          '- If the source contains 飲み放題なし, rewrite it as a parenthetical or clear option label such as （飲み放題なし） rather than a stiff prefix.',
          '- If title_is_price_only is 1, never keep the price string as the title; infer the actual menu name from the description and move the price to price_amount when possible.',
          '- When the title is price-only and the description is a list of menu items, create a friendly group title based on the listed items instead of the price text.',
          '- The rewritten title must not be the same as the source wording; it should read as a deliberate copy rewrite.',
          '- Keep titles compact, but allow natural menu appeal when supported by the source.',
          '- Decorative symbols may be used sparingly only when they improve readability; do not preserve source symbols mechanically.',
          '- Line breaks may be used when they improve readability or visual rhythm.',
        ]
      : [
          '- For descriptions, rewrite more actively than a cleanup: make the text easy to scan and useful for a customer choosing a menu.',
          '- Preserve facts, but you may substantially reorder, condense, split, or reframe the sentence to sound natural.',
          '- Avoid stiff literal phrases. Prefer customer-facing phrasing that explains what is included, what kind of option it is, and when it is useful.',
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
    '- Keep the meaning faithful and menu-appropriate, but rewrite aggressively for readability and local customer appeal.',
    '- Do not invent ingredients, prices, discounts, rankings, or unsupported claims, but tasteful menu-copy phrasing is allowed.',
    '- Preserve dish identity, ingredients, counts, options, and cooking methods when present.',
    '- If type(i) is provided, treat the text as informational menu content rather than a dish label.',
    '- If the source is a title, keep it short like structured menu data.',
    '- If the source is a description, normalize broken phrasing into compact natural Japanese.',
    '- The rewritten text must be a rewrite, not a copy cleanup; do not keep the source wording as-is.',
    '- If title_is_price_only is 1, the title must be inferred from the description rather than echoing the price string.',
    '- If the source description is a list, use line breaks or tidy bullets to keep each item readable and distinct.',
    '- Decorative symbols may be used sparingly when helpful, but do not preserve source punctuation mechanically.',
    '- Line breaks are allowed when they improve readability or menu-board rhythm.',
    '- Compact payload schema: m=[title_ja, description_ja, price_text, title_is_price_only(0|1), type(f|d|p|i)]',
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
          '- For titles, rewrite actively into a native menu-board label, not a literal normalized label.',
          '- Prefer user-friendly Korean/English-ready meaning over rigid source order; the Japanese rewrite may substantially reorganize the source when meaning is preserved.',
          '- Add helpful clarifiers such as コース仕立て, 全◯品, 飲み放題付き, 飲み放題なし, 手巻き盛り合わせ only when already supported by the source.',
          '- If the source contains 飲み放題なし, rewrite it as a parenthetical or clear option label such as （飲み放題なし） rather than a stiff prefix.',
          '- If title_is_price_only is 1, never keep the price string as the title; infer the actual menu name from the description and move the price to price_amount when possible.',
          '- When the title is price-only and the description is a list of menu items, create a friendly group title based on the listed items instead of the price text.',
          '- The rewritten title must not be the same as the source wording; it should read as a deliberate copy rewrite.',
          '- Keep titles compact, but allow natural menu appeal when supported by the source.',
          '- Decorative symbols may be used sparingly only when they improve readability; do not preserve source symbols mechanically.',
          '- Line breaks may be used when they improve readability or visual rhythm.',
        ]
      : [
          '- For descriptions, rewrite more actively than a cleanup: make the text easy to scan and useful for a customer choosing a menu.',
          '- Preserve facts, but you may substantially reorder, condense, split, or reframe the sentence to sound natural.',
          '- Avoid stiff literal phrases. Prefer customer-facing phrasing that explains what is included, what kind of option it is, and when it is useful.',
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
    '- Keep meaning faithful and menu-appropriate, but rewrite aggressively for readability and local customer appeal.',
    '- Do not invent ingredients, prices, discounts, rankings, or unsupported claims, but tasteful menu-copy phrasing is allowed.',
    '- Preserve dish identity, ingredients, counts, options, and methods when present.',
    '- If type(i) is provided, treat the text as informational menu content rather than a dish label.',
    '- If source is a title, keep it short like structured menu data.',
    '- If source is a description, normalize broken phrasing into compact natural Japanese.',
    '- The rewritten text must be a rewrite, not a copy cleanup; do not keep the source wording as-is.',
    '- If title_is_price_only is 1, the title must be inferred from the description rather than echoing the price string.',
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
    '- Do not invent unsupported details, but natural customer-facing category copy is allowed.',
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
    '- Do not invent unsupported details, but natural customer-facing category copy is allowed.',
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
    'Return strict JSON only with shape: {"items":[...]}.',
    'Do not add extra keys.',
    'If a field is too sparse to rewrite faithfully, return an empty string for that localized field instead of inventing content.',
    'Keep all output factual and menu-board appropriate, but rewrite actively for readability and local customer appeal.',
    'For titles and group names, use native menu-board copy instead of literal normalization; the output must be a deliberate rewrite rather than a direct copy.',
    'For descriptions, make the text useful for a customer choosing a menu: explain included items/options clearly, remove stiffness, and keep unsupported claims out.',
    'Decorative symbols may be used sparingly when they improve readability or style, but do not preserve source punctuation mechanically.',
    'Line breaks are allowed and encouraged when they improve readability or menu-board rhythm.',
    'Use item objects with kind="menu_group" or kind="menu".',
    'For menu_group items, output: key, order, name{ja,en,ko}, description{ja,en,ko}.',
    'For menu items, output: key, order, group_key, type, is_signature, currency, price_text, price_note, price_amount, price_amount_from_text, price_in_title, price_in_description, title_has_price, description_has_price, title{ja,en,ko}, description{ja,en,ko}, thumbnail_url.',
    'If a field is unknown, keep it null, empty, or omitted only when the same top-level keys remain; never add new keys.',
    'If title or description contains a price expression, detect it and move the numeric amount into price_amount when possible.',
    'Remove the price expression from title/description in the rewritten text.',
    'If price is present but cannot be confidently normalized, preserve price_amount from the input if present.',
    'If source type is info, keep it informational and do not turn it into a dish label.',
    'Output localized fields with keys: {"ja": string, "en": string, "ko": string}.',
    'For menu items, do not change the semantic type unless the source is clearly informational; keep the provided type otherwise.',
    '',
    `menu_groups JSON: ${JSON.stringify(args.groups)}`,
    `menus JSON: ${JSON.stringify(args.menus)}`,
  ].join('\n')
}

function buildMenuGroupsBatchPrompt(args: {
  groups: MenuContentUnifiedBatchGroupInput[]
}) {
  const items = buildCompactMenuGroupPromptItems(args.groups)

  return [
    'You rewrite and translate Japanese menu groups for a restaurant menu system.',
    'Return strict JSON only with shape: {"items":[["g", key, name_ja, name_en, name_ko, description_ja, description_en, description_ko], ...]}.',
    'Do not add extra keys.',
    'If a field is too sparse to rewrite faithfully, return an empty string for that localized field instead of inventing content.',
    'Keep all output factual and menu-board appropriate, but rewrite actively for readability and local customer appeal.',
    'For names, use native menu-board category copy instead of literal normalization; the output must still be a deliberate rewrite rather than a direct copy.',
    'For descriptions, make the text useful for a customer choosing a menu while keeping unsupported claims out.',
    'Decorative symbols may be used sparingly when they improve readability or style, but do not preserve source punctuation mechanically.',
    'Line breaks are allowed and encouraged when they improve readability or menu-board rhythm.',
    'Output one tuple per item, in the same order as input.',
    'For menu_group items, output: ["g", key, name_ja, name_en, name_ko, description_ja, description_en, description_ko].',
    '',
    `Groups JSON: ${JSON.stringify(items)}`,
  ].join('\n')
}

function buildMenuItemsBatchPrompt(args: {
  drinkCategoryIndex: string | null
  foodCategoryIndex: string | null
  items: CompactMenuPromptItem[]
}) {
  const items = args.items
  const candidateSections = [
    args.foodCategoryIndex
      ? `Food candidates:\n${args.foodCategoryIndex}`
      : null,
    args.drinkCategoryIndex
      ? `Drink candidates:\n${args.drinkCategoryIndex}`
      : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join('\n')

  return [
    'You rewrite Japanese menu items, translate them to English and Korean, and classify menu items into categories in one pass.',
    'Return strict JSON only with shape: {"items":[["m", key, type, price_amount, currency, title_ja, title_en, title_ko, description_ja, description_en, description_ko, [category_indexes...]], ...]}.',
    'Do not add extra keys.',
    'For sparse source fields, return an empty string instead of inventing content.',
    'Keep output factual and menu-board appropriate, but rewrite actively for readability and local customer appeal.',
    'Titles and descriptions should sound like user-facing menu copy, not database normalization or literal translation.',
    'For Korean, localize naturally for Korean users: use readable phrases such as 음료 미포함, 무제한 음료 포함, 모두 10종류의 코스요리, 손말이 모둠 when appropriate; avoid stiff literal phrases such as 전 10품 코스 unless it is the best natural choice.',
    'For English, localize naturally for English-speaking users; avoid word-for-word Japanese order when a smoother menu phrase is possible.',
    'Do not end Korean or English title/description fields with a period unless the punctuation is needed for clarity.',
    'If a menu title is price-only, never keep the price string as the title; infer the actual menu name from the description and move the numeric amount into price_amount when possible.',
    'If a menu description is a bullet list or fragment list, preserve every distinct item and reflow it into readable Japanese with line breaks or tidy bullets when that improves clarity.',
    'Output one tuple per item, in the same order as input.',
    'For menu items, output: ["m", key, type, price_amount, currency, title_ja, title_en, title_ko, description_ja, description_en, description_ko, [category_indexes...]].',
    'Menu categories must use category indexes from the candidate lists, not slug strings.',
    'Choose up to 3 categories per menu item.',
    'Prefer the most specific matching leaf category first; add broader parent categories only when the item is too broad, ambiguous, or clearly spans multiple levels.',
    'If a menu item cannot be categorized confidently, return an empty categories array.',
    'Use the source item data directly. Do not infer missing fields that are not supported.',
    'If type is info, keep the menu informational.',
    'Compact input schema: items=[[key, title_ja, description_ja, price_text, type, is_signature(0|1), title_is_price_only(0|1)], ...]',
    '',
    `Items JSON: ${JSON.stringify(items)}`,
    candidateSections,
  ].join('\n')
}

type UnifiedCompactMenuInputItem = [
  string,
  string,
  string,
  string,
  'food' | 'party' | 'drink' | 'info',
  0 | 1,
  0 | 1,
]

function buildUnifiedMenuContentBatchPrompt(args: {
  drinkCategoryIndex: string | null
  foodCategoryIndex: string | null
  items: Array<
    ['g', string, string, string] | ['m', ...UnifiedCompactMenuInputItem]
  >
}) {
  const candidateSections = [
    args.foodCategoryIndex
      ? `Food candidates:\n${args.foodCategoryIndex}`
      : null,
    args.drinkCategoryIndex
      ? `Drink candidates:\n${args.drinkCategoryIndex}`
      : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join('\n')

  return [
    'You rewrite Japanese menu groups and menu items, translate them to English and Korean, and classify menu items into categories in one pass.',
    'Return strict JSON only with shape: {"items":[...]}',
    'Do not add extra keys.',
    'For sparse source fields, return an empty string instead of inventing content.',
    'Keep output factual and menu-board appropriate, but rewrite actively for readability and local customer appeal.',
    'Titles and descriptions should sound like user-facing menu copy, not database normalization or literal translation.',
    'For Korean, localize naturally for Korean users: use readable phrases such as 음료 미포함, 무제한 음료 포함, 모두 10종류의 코스요리, 손말이 모둠 when appropriate; avoid stiff literal phrases such as 전 10품 코스 unless it is the best natural choice.',
    'For English, localize naturally for English-speaking users; avoid word-for-word Japanese order when a smoother menu phrase is possible.',
    'Do not end Korean or English title/description fields with a period unless the punctuation is needed for clarity.',
    'If a menu title is price-only, never keep the price string as the title; infer the actual menu name from the description and move the numeric amount into price_amount when possible.',
    'If a menu description is a bullet list or fragment list, preserve every distinct item and reflow it into readable Japanese with line breaks or tidy bullets when that improves clarity.',
    'Output tuples in the same order as input.',
    'For menu_group rows: ["g", key, name_ja, name_en, name_ko, description_ja, description_en, description_ko].',
    'For menu rows: ["m", key, type, price_amount, currency, title_ja, title_en, title_ko, description_ja, description_en, description_ko, [category_indexes...]].',
    'Menu categories must use category indexes from the candidate lists, not slug strings.',
    'Choose up to 3 categories per menu item.',
    'Prefer the most specific matching leaf category first; add broader parent categories only when the item is too broad, ambiguous, or clearly spans multiple levels.',
    'If a menu item cannot be categorized confidently, return an empty categories array.',
    'Use the source item data directly. Do not infer missing fields that are not supported.',
    'If type is info, keep the menu informational.',
    'Compact input schema: items=[[kind(g|m), key, title_ja, description_ja, price_text, type, is_signature(0|1), title_is_price_only(0|1)], ...]',
    '',
    `Items JSON: ${JSON.stringify(args.items)}`,
    candidateSections,
  ].join('\n')
}

export class MenuContentService {
  private readonly translator: TranslationService
  private llmRequests = 0
  private requestSeq = 0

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

  private async createChatCompletion(
    args: Parameters<LLMClient['createChatCompletion']>[0],
  ) {
    this.llmRequests += 1
    return this.client.createChatCompletion(args)
  }

  private nextRequestId() {
    this.requestSeq += 1
    return this.requestSeq
  }

  private logRequestStarted(args: {
    model: string
    operation: string
    requestId: number
    requestSummary?: Record<string, unknown>
  }) {
    console.log('[menu-content] request started', {
      model: args.model,
      operation: args.operation,
      requestId: args.requestId,
      ...(args.requestSummary ?? {}),
    })
  }

  private logRequestCompleted(args: {
    durationMs: number
    model: string
    operation: string
    requestId: number
    responseSummary?: Record<string, unknown>
  }) {
    console.log('[menu-content] request completed', {
      durationMs: args.durationMs,
      model: args.model,
      operation: args.operation,
      requestId: args.requestId,
      ...(args.responseSummary ?? {}),
    })
  }

  private logRequestFailed(args: {
    durationMs: number
    error: unknown
    model: string
    operation: string
    requestId: number
  }) {
    const serialized = serializeError(args.error)
    console.error('[menu-content] request failed', {
      durationMs: args.durationMs,
      errorCause: serialized.cause,
      errorMessage: serialized.message,
      errorName: serialized.name,
      model: args.model,
      operation: args.operation,
      requestId: args.requestId,
    })
  }

  private async createLoggedChatCompletion(args: {
    messages: Parameters<LLMClient['createChatCompletion']>[0]['messages']
    model: string
    operation: string
    requestSummary?: Record<string, unknown>
    responseSummary?: (response: string) => Record<string, unknown>
    temperature?: number
  }): Promise<string> {
    const requestId = this.nextRequestId()
    const startedAt = Date.now()
    this.logRequestStarted({
      model: args.model,
      operation: args.operation,
      requestId,
      requestSummary: args.requestSummary,
    })

    try {
      const response = await this.createChatCompletion({
        messages: args.messages,
        model: args.model,
        ...(args.temperature !== undefined
          ? { temperature: args.temperature }
          : {}),
      })
      const durationMs = Date.now() - startedAt
      this.logRequestCompleted({
        durationMs,
        model: args.model,
        operation: args.operation,
        requestId,
        responseSummary: args.responseSummary?.(response),
      })
      return response
    } catch (error) {
      this.logRequestFailed({
        durationMs: Date.now() - startedAt,
        error,
        model: args.model,
        operation: args.operation,
        requestId,
      })
      throw error
    }
  }

  private async rewrite(
    prompt: string,
    sourceText: string,
    allowBlankOutput = false,
  ) {
    const response = await this.createLoggedChatCompletion({
      operation: 'rewrite single field',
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
      responseSummary: (value) => {
        try {
          const payload = parseJsonObject<RewriteResponse>(value)
          return {
            has_rewritten_ja: Boolean(cleanText(payload.rewritten_ja)),
            response_chars: value.length,
          }
        } catch {
          return {
            response_chars: value.length,
          }
        }
      },
      ...(supportsCustomTemperature(this.rewriteModel)
        ? { temperature: 0.1 }
        : {}),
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
    const response = await this.createLoggedChatCompletion({
      operation: 'rewrite batch',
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
      responseSummary: (value) => {
        try {
          const payload = parseJsonObject<BatchRewriteResponse>(value)
          return {
            items_returned: Array.isArray(payload.items)
              ? payload.items.length
              : 0,
            response_chars: value.length,
          }
        } catch {
          return {
            response_chars: value.length,
          }
        }
      },
      ...(supportsCustomTemperature(this.rewriteModel)
        ? { temperature: 0.1 }
        : {}),
    })

    const payload = parseJsonObject<BatchRewriteResponse>(response)
    const rewrittenById = new Map<string, string>()

    for (const item of payload.items ?? []) {
      const id = cleanText(item.id)
      if (!id) continue
      const source = cleanText(args.fallbackSourceById.get(id))
      const rewritten = cleanText(item.rewritten_ja)
      const finalValue = rewritten || (args.allowBlankOutput ? '' : source)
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

    const requestId = this.nextRequestId()
    const startedAt = Date.now()
    this.logRequestStarted({
      model: this.translationModel,
      operation: `translate ${args.kind}`,
      requestId,
      requestSummary: {
        source_chars: source.length,
        target_locales: ['en', 'ko'],
      },
    })

    try {
      const translations = await this.translator.translateText({
        kind: args.kind,
        promptProfile: 'factual-menu',
        sourceLocale: 'ja',
        targetLocales: ['en', 'ko'],
        text: source,
      })
      this.logRequestCompleted({
        durationMs: Date.now() - startedAt,
        model: this.translationModel,
        operation: `translate ${args.kind}`,
        requestId,
        responseSummary: {
          en_chars: cleanText(translations.en).length,
          ko_chars: cleanText(translations.ko).length,
          locales_returned: Object.values(translations).filter((value) =>
            Boolean(cleanText(value)),
          ).length,
        },
      })

      return {
        en: cleanText(translations.en),
        ja: source,
        ko: cleanText(translations.ko),
        source_ja: source,
      }
    } catch (error) {
      this.logRequestFailed({
        durationMs: Date.now() - startedAt,
        error,
        model: this.translationModel,
        operation: `translate ${args.kind}`,
        requestId,
      })
      throw error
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
        ? '- Keep label-like outputs compact, natural, and menu-board friendly. Localize the phrase rather than following Japanese word order literally.'
        : '- Keep description outputs factual, natural, and useful for a customer choosing a menu. Localize the phrase rather than following Japanese word order literally.'

    const prompt = [
      'Translate Japanese menu text items into English and Korean.',
      'Return JSON only with shape: {"items":[{"id": string, "en": string, "ko": string}]}.',
      'Rules:',
      '- Preserve meaning faithfully. Do not add unsupported claims, ingredients, prices, discounts, or rankings.',
      '- Translate for Korean and English readers, not for Japanese grammar. Reorder words freely when it improves naturalness.',
      '- For Korean, prefer natural menu wording such as 음료 미포함, 무제한 음료 포함, 모두 10종류의 코스요리, 손말이 모둠, 구성 when appropriate.',
      '- Avoid stiff literal Korean such as 전 10품 코스 when a friendlier phrase is possible.',
      '- Do not end Korean or English outputs with a period unless needed for clarity.',
      style,
      `Items JSON: ${JSON.stringify(normalizedItems)}`,
    ].join('\n')

    const response = await this.createLoggedChatCompletion({
      operation: `translate batch ${args.kind}`,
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
      responseSummary: (value) => {
        try {
          const payload = parseJsonObject<BatchTranslationResponse>(value)
          return {
            items_returned: Array.isArray(payload.items)
              ? payload.items.length
              : 0,
            response_chars: value.length,
          }
        } catch {
          return {
            response_chars: value.length,
          }
        }
      },
      ...(supportsCustomTemperature(this.translationModel)
        ? { temperature: 0.1 }
        : {}),
    })

    const payload = parseJsonObject<BatchTranslationResponse>(response)
    const translatedById = new Map<
      string,
      Pick<RewrittenLocalizedField, 'en' | 'ko'>
    >()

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
        payload: buildCompactMenuRewritePayload(item.input) as Record<
          string,
          unknown
        >,
      }))
      .filter((item) => item.id && item.sourceText)

    if (normalized.length === 0) {
      return new Map()
    }

    const fallbackSourceById = new Map(
      normalized.map((item) => [item.id, item.sourceText]),
    )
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
      items: Array.from(rewrittenById.entries()).map(([id, sourceText]) => ({
        id,
        sourceText,
      })),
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
        payload: buildCompactMenuGroupRewritePayload(item.input) as Record<
          string,
          unknown
        >,
      }))
      .filter((item) => item.id && item.sourceText)

    if (normalized.length === 0) {
      return new Map()
    }

    const fallbackSourceById = new Map(
      normalized.map((item) => [item.id, item.sourceText]),
    )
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
      items: Array.from(rewrittenById.entries()).map(([id, sourceText]) => ({
        id,
        sourceText,
      })),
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

    const response = await this.createLoggedChatCompletion({
      operation: 'rewrite menu groups + menus batch',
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
      responseSummary: (value) => {
        try {
          const payload = parseJsonObject<BatchMenuContentResponse>(value)
          return {
            menu_groups_returned: Array.isArray(payload.menu_groups)
              ? payload.menu_groups.length
              : 0,
            menus_returned: Array.isArray(payload.menus)
              ? payload.menus.length
              : 0,
            response_chars: value.length,
          }
        } catch {
          return {
            response_chars: value.length,
          }
        }
      },
      ...(supportsCustomTemperature(this.rewriteModel)
        ? { temperature: 0.1 }
        : {}),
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

  async rewriteTranslateMenuGroupsBatch(args: {
    groups: MenuContentUnifiedBatchGroupInput[]
  }): Promise<MenuContentUnifiedBatchOutput> {
    const groupInputs = args.groups.filter(
      (item) => item.name_ja || item.description_ja,
    )

    if (groupInputs.length === 0) {
      return {
        menu_categories: [],
        menu_groups: [],
        menus: [],
        parse_error: null,
        raw_response: null,
        valid_json: true,
      }
    }

    const response = await this.createLoggedChatCompletion({
      operation: 'rewrite menu groups batch',
      messages: [
        {
          content:
            'You are a precise Japanese menu editor and translator. Output strict JSON only.',
          role: 'system',
        },
        {
          content: buildMenuGroupsBatchPrompt({
            groups: groupInputs,
          }),
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      responseSummary: (value) => {
        try {
          const payload = parseJsonObject<CompactMenuGroupResponse>(value)
          return {
            items_returned: Array.isArray(payload.items)
              ? payload.items.length
              : 0,
            response_chars: value.length,
          }
        } catch {
          return {
            response_chars: value.length,
          }
        }
      },
      ...(supportsCustomTemperature(this.rewriteModel)
        ? { temperature: 0.1 }
        : {}),
    })

    const parsed = safeParseJsonObject<CompactMenuGroupResponse>(response)
    const groupByKey = new Map<string, MenuGroupOutputItem>()

    for (const item of parsed.parsed?.items ?? []) {
      if (!Array.isArray(item) || item[0] !== 'g') continue
      const key = cleanText(item[1])
      if (!key) continue
      const source = groupInputs.find((group) => group.key === key)
      groupByKey.set(key, {
        description: {
          en: cleanText(item[6]),
          ja: cleanText(item[5]),
          ko: cleanText(item[7]),
          source_ja: cleanText(source?.description_ja),
        },
        key,
        name: {
          en: cleanText(item[3]),
          ja: cleanText(item[2]),
          ko: cleanText(item[4]),
          source_ja: cleanText(source?.name_ja),
        },
        order: source?.order ?? null,
      })
    }

    const normalizedGroups: MenuGroupOutputItem[] = groupInputs.map((group) => {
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
        }
      )
    })

    return {
      menu_categories: [],
      menu_groups: normalizedGroups,
      menus: [],
      parse_error: parsed.validJson ? null : parsed.parseError,
      raw_response: parsed.validJson ? null : response,
      valid_json: parsed.validJson,
    }
  }

  async rewriteTranslateCategorizeMenuItemsBatch(args: {
    drinkCategories: CategoryCandidate[]
    foodCategories: CategoryCandidate[]
    menus: MenuContentUnifiedBatchMenuInput[]
  }): Promise<MenuContentUnifiedBatchOutput> {
    const menuInputs = args.menus.filter(
      (item) => item.title_ja || item.description_ja || item.price_text,
    )

    if (menuInputs.length === 0) {
      return {
        menu_categories: [],
        menu_groups: [],
        menus: [],
        parse_error: null,
        raw_response: null,
        valid_json: true,
      }
    }

    const menusForPool = menuInputs.map((menu) => ({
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
      menuGroups: [],
      menus: menusForPool,
    })
    const foodCategoryIndex = menuPool.needsFoodPool
      ? buildCompactCategoryIndex(args.foodCategories)
      : null
    const drinkCategoryIndex = menuPool.needsDrinkPool
      ? buildCompactCategoryIndex(args.drinkCategories)
      : null

    const compactItems: CompactMenuPromptItem[] = menuInputs.map((menu) => [
      menu.key,
      menu.title_ja,
      menu.description_ja,
      menu.price_text,
      menu.type,
      menu.is_signature ? 1 : 0,
      menu.title_is_price_only ? 1 : 0,
    ])

    const response = await this.createLoggedChatCompletion({
      operation: 'rewrite menu items + categorize batch',
      messages: [
        {
          content:
            'You are a precise Japanese menu editor and taxonomy linker. Output strict JSON only.',
          role: 'system',
        },
        {
          content: buildMenuItemsBatchPrompt({
            drinkCategoryIndex: drinkCategoryIndex?.lines ?? null,
            foodCategoryIndex: foodCategoryIndex?.lines ?? null,
            items: compactItems,
          }),
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      responseSummary: (value) => {
        try {
          const payload = parseJsonObject<CompactMenuItemsResponse>(value)
          return {
            menu_items: (payload.items ?? []).filter(
              (item) => Array.isArray(item) && item[0] === 'm',
            ).length,
            response_chars: value.length,
          }
        } catch {
          return {
            response_chars: value.length,
          }
        }
      },
      ...(supportsCustomTemperature(this.rewriteModel)
        ? { temperature: 0.1 }
        : {}),
    })

    const parsed = safeParseJsonObject<CompactMenuItemsResponse>(response)
    const menuByOutputKey = new Map<string, MenuOutputItem>()
    const menuCategoryByKey = new Map<string, MenuContentMenuCategoryItem>()
    const allowedSlugs = new Set([
      ...args.foodCategories.map((category) => category.slug),
      ...args.drinkCategories.map((category) => category.slug),
    ])
    const foodIndex =
      foodCategoryIndex?.slugByIndex ?? new Map<number, string>()
    const drinkIndex =
      drinkCategoryIndex?.slugByIndex ?? new Map<number, string>()

    for (const item of parsed.parsed?.items ?? []) {
      if (!Array.isArray(item) || item[0] !== 'm') continue
      const key = cleanText(item[1])
      if (!key) continue
      const source = menuInputs.find((menu) => menu.key === key)
      const categories = Array.isArray(item[11]) ? item[11] : []
      const type =
        item[2] === 'food' ||
        item[2] === 'party' ||
        item[2] === 'drink' ||
        item[2] === 'info'
          ? item[2]
          : source?.type ?? 'food'
      const priceAmount = typeof item[3] === 'number' ? item[3] : null
      const currency = cleanText(item[4]) || 'JPY'

      menuByOutputKey.set(key, {
        currency,
        description: {
          en: cleanText(item[9]),
          ja: cleanText(item[8]),
          ko: cleanText(item[10]),
          source_ja: cleanText(source?.description_ja),
        },
        description_has_price: false,
        group_key: cleanText(source?.group_key),
        is_signature: Boolean(source?.is_signature),
        key,
        order: source?.order ?? 0,
        price_amount: priceAmount,
        price_amount_from_text: priceAmount,
        price_in_description: false,
        price_in_title: false,
        price_note: null,
        price_text: cleanText(source?.price_text),
        thumbnail_url: null,
        title: {
          en: cleanText(item[6]),
          ja: cleanText(item[5]),
          ko: cleanText(item[7]),
          source_ja: cleanText(source?.title_ja),
        },
        title_has_price: false,
        type,
      })

      menuCategoryByKey.set(key, {
        categories: normalizeCategorySelection({
          allowedSlugs,
          maxCount: 3,
          slugByIndex: type === 'drink' ? drinkIndex : foodIndex,
          value: categories,
        }),
        menu_key: key,
        menu_kind: type === 'food' || type === 'drink' ? type : 'unknown',
      })
    }

    const normalizedMenus: MenuOutputItem[] = menuInputs.map((menu) => {
      const existing = menuByOutputKey.get(menu.key)
      return (
        existing ?? {
          currency: 'JPY',
          description: {
            en: '',
            ja: '',
            ko: '',
            source_ja: menu.description_ja,
          },
          description_has_price: false,
          group_key: cleanText(menu.group_key),
          is_signature: menu.is_signature === true,
          key: menu.key,
          order: menu.order ?? 0,
          price_amount: null,
          price_amount_from_text: null,
          price_in_description: false,
          price_in_title: false,
          price_note: null,
          price_text: cleanText(menu.price_text),
          thumbnail_url: null,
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

    const menuCategories: MenuContentMenuCategoryItem[] = menuInputs.map(
      (menu) => {
        const existing = menuCategoryByKey.get(menu.key)
        return (
          existing ?? {
            categories: [],
            menu_key: menu.key,
            menu_kind: 'unknown' as const,
          }
        )
      },
    )

    return {
      menu_categories: menuCategories,
      menu_groups: [],
      menus: normalizedMenus,
      parse_error: parsed.validJson ? null : parsed.parseError,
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
    const groupsResult = await this.rewriteTranslateMenuGroupsBatch({
      groups: args.groups,
    })
    const menusResult = await this.rewriteTranslateCategorizeMenuItemsBatch({
      drinkCategories: args.drinkCategories,
      foodCategories: args.foodCategories,
      menus: args.menus,
    })

    return {
      menu_categories: menusResult.menu_categories,
      menu_groups: groupsResult.menu_groups,
      menus: menusResult.menus,
      parse_error:
        groupsResult.parse_error ||
        menusResult.parse_error ||
        null,
      raw_response:
        [groupsResult.raw_response, menusResult.raw_response]
          .filter((value): value is string => Boolean(value))
          .join('\n') || null,
      valid_json: groupsResult.valid_json && menusResult.valid_json,
    }
  }
}

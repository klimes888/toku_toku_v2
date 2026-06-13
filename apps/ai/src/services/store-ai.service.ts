import type { LLMClient } from '@repo/ai'
import type { LocalizedText } from '@repo/types'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import type { StoreAiInput, StoreAiOutput } from '../types/store-ai.types'

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function clamp01(value: unknown) {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

function normalizeLocalizedText(value: unknown) {
  const obj =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    en: cleanText(obj.en),
    ja: cleanText(obj.ja),
    ko: cleanText(obj.ko),
  } satisfies LocalizedText
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

type RawStoreAiResponse = {
  tags?: {
    drink?: { en?: string; ja?: string; ko?: string } | null
    purpose?: { en?: string; ja?: string; ko?: string } | null
    store_type?: { en?: string; ja?: string; ko?: string } | null
    mood?: { en?: string; ja?: string; ko?: string } | null
    gender?: { en?: string; ja?: string; ko?: string } | null
    age_group?: { en?: string; ja?: string; ko?: string } | null
    interaction?: { en?: string; ja?: string; ko?: string } | null
  } | null
  rating?: {
    value?: number | null
    confidence_score?: number
    reason?: { en?: string; ja?: string; ko?: string }
  }
  notice?: { en?: string; ja?: string; ko?: string }
  descript?: { en?: string; ja?: string; ko?: string }
  is_izakaya?: boolean | null
  is_izakaya_confidence_score?: number
  is_izakaya_reason_en?: string
  sub_descript?: { en?: string; ja?: string; ko?: string }
  summary?: { en?: string; ja?: string; ko?: string }
}

function buildPrompt(input: StoreAiInput) {
  return [
    'You generate store fields for a Japanese dining/drinking venue record.',
    'Return JSON only with this strict shape:',
    '{"tags":{"drink":Tag|null,"purpose":Tag|null,"store_type":Tag|null,"mood":Tag|null,"gender":Tag|null,"age_group":Tag|null,"interaction":Tag|null},"rating":{"value":number|null,"confidence_score":number,"reason":{"ja":string,"ko":string,"en":string}},"is_izakaya":boolean,"is_izakaya_confidence_score":number,"is_izakaya_reason_en":string,"notice":{"ja":string,"ko":string,"en":string},"descript":{"ja":string,"ko":string,"en":string},"sub_descript":{"ja":string,"ko":string,"en":string},"summary":{"ja":string,"ko":string,"en":string}}',
    'Where Tag is {"ja":string,"ko":string,"en":string}.',
    'Rules:',
    '- tags: up to 7 tags total, exactly one per category at most. If not supported, output null for that category.',
    '-   Categories (one tag each, optional):',
    '-   1) drink: representative or popular drink (e.g., "시원한 맥주", "달콤한 사워").',
    '-   2) purpose: visit purpose (e.g., "회식", "가족 모임").',
    '-   3) store_type: what kind of bar (e.g., "선술집", "타치노미", "야타이"). Do NOT output "이자카야".',
    '-   4) mood: atmosphere (e.g., "활기찬", "소란스러운", "차분한").',
    '-   5) gender: gender mix (e.g., "여성이 많은", "혼성", "남성이 많은"). Only when clearly supported.',
    '-   6) age_group: audience age group (e.g., "20대 많은", "30대 많은"). Only when clearly supported.',
    '-   7) interaction: interaction style (e.g., "혼술", "친구 사귀기", "대화 편한").',
    '-   CRITICAL: Each tag MUST be one short keyword/phrase (not a sentence). Avoid prices/numbers/deals.',
    '-   If evidence is weak or missing, leave the category null (do not guess).',
    '- is_izakaya: boolean. Set true only when the venue is clearly a drinking-oriented izakaya-like place with alcohol, snacks, and evening/social drinking use. Set false for restaurants, cafes, lunch-focused places, bakeries, or anything unclear.',
    '- is_izakaya_confidence_score: 0.0-1.0 reflecting how certain you are about the izakaya judgement.',
    '- is_izakaya_reason_en: <= 80 characters. Briefly explain the judgment in English.',
    '- If evidence is weak or mixed, set is_izakaya to false and lower the confidence score.',
    '- All text must be based on the input facts, but written in an engaging, natural, and readable tone (No robotic direct translations).',
    '- notice: up to 3 lines separated by "\\n". Each line is a user-facing caution (e.g., smoking, noisy, salty, cash-only).',
    '  - Include a notice line only when clearly supported by reviews/menus/ratings in the input.',
    '  - When subjective or weakly supported, hedge (e.g., "〜と感じる人もいます"). Avoid confident claims.',
    '- descript: 1-2 sentences. Write a trendy, user-facing intro for people in their mid-to-late 20s.',
    '-   Do not merely summarize ingredients or facts. Make the first sentence show the eating/drinking scene, atmosphere, or why a user would choose this place.',
    '-   Lead with concrete appeal such as signature dishes, charcoal aroma, local vibe, casual drinks with friends, date/night-out fit, or easy drop-in mood, but only when supported by the input.',
    '-   Avoid stiff phrases like "popular and homey tavern", "대중적이고 가정적인", or direct translated catalog wording.',
    '-   Prefer natural, modern copy such as "편하게 한잔", "로컬 감성", "친구와 가볍게", "술이 술술 들어가는", "부담 없이 들르기 좋은" when supported by the input.',
    '-   Keep it polished, not exaggerated. Do not invent hype, popularity, age appeal, or visit purpose without evidence.',
    '- sub_descript: 2-4 sentences. Expand descript with concrete, scannable details that help the user decide whether to visit.',
    '-   Cover the most relevant supported facts among signature menus, drink options, price/value, seating, atmosphere, group suitability, lunch/dinner use, courses, and limitations.',
    '-   Keep the order user-centered: what to eat/drink -> what the place feels good for -> practical notes.',
    '-   Do not repeat descript verbatim. Add specific details that were not already used in descript.',
    '-   Avoid hype and brochure wording. Use natural guide-like copy, but keep it factual and grounded.',
    '-   If evidence is sparse, write fewer sentences and focus only on confirmed menus/atmosphere.',
    '- summary: 1-2 short sentences. Write a quick recommendation snippet that tells who should choose this place and why.',
    '-   Make it easy to scan in a card/list UI. Lead with the strongest supported reason to visit.',
    '-   Prefer patterns like "X를 먹고 싶을 때", "Y한 분위기에서 한잔하고 싶을 때", or "Z 용도로 좋음" when supported by input.',
    '-   Do not introduce new facts that are absent from descript/sub_descript/input.',
    '-   Do not overclaim popularity, trendiness, date suitability, gender/age fit, or local fame unless directly supported.',
    '-   If evidence is sparse, keep it broad and practical rather than promotional.',
    '- sub_descript: 2-4 sentences. Expand descript with concrete, scannable details that help the user decide whether to visit.',
    '-   Cover the most relevant supported facts among signature menus, drink options, price/value, seating, atmosphere, group suitability, lunch/dinner use, courses, and limitations.',
    '-   Keep the order user-centered: what to eat/drink -> what the place feels good for -> practical notes.',
    '-   Do not repeat descript verbatim. Add specific details that were not already used in descript.',
    '-   Avoid hype and brochure wording. Use natural guide-like copy, but keep it factual and grounded.',
    '-   If evidence is sparse, write fewer sentences and focus only on confirmed menus/atmosphere.',
    '- summary: 1-2 short sentences. Write a quick recommendation snippet that tells who should choose this place and why.',
    '-   Make it easy to scan in a card/list UI. Lead with the strongest supported reason to visit.',
    '-   Prefer patterns like "X를 먹고 싶을 때", "Y한 분위기에서 한잔하고 싶을 때", or "Z 용도로 좋음" when supported by input.',
    '-   Do not introduce new facts that are absent from descript/sub_descript/input.',
    '-   Do not overclaim popularity, trendiness, date suitability, gender/age fit, or local fame unless directly supported.',
    '-   If evidence is sparse, keep it broad and practical rather than promotional.',
    '- rating.value: conservative overall score 0.0-5.0 (one decimal).',
    '  - Synthesize from available signals: ratings (with vote_count), reviews, and store_profile.total_rating.',
    '  - If evidence is insufficient (few reviews and missing/low vote_count), set value to null.',
    '  - Do not copy Tabelog/Google score directly. Use them only as weak signals.',
    '- rating.confidence_score: 0.0-1.0 based on evidence strength.',
    '- rating.reason: short (<=80 chars per language). If rating is null, explain "data insufficient" explicitly.',
    `Input JSON: ${JSON.stringify(input)}`,
  ].join('\n')
}

export class StoreAiService {
  constructor(
    private readonly client: LLMClient,
    private readonly model: string,
  ) {}

  async generate(
    input: StoreAiInput,
  ): Promise<Omit<StoreAiOutput, 'meta' | 'store_ref'>> {
    const response = await this.client.createChatCompletion({
      messages: [
        { role: 'system', content: 'You output JSON only.' },
        { role: 'user', content: buildPrompt(input) },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0.2 } : {}),
    })

    const parsed = parseJsonObject<RawStoreAiResponse>(response)

    const tagsByCategory =
      parsed.tags && typeof parsed.tags === 'object'
        ? (parsed.tags as NonNullable<RawStoreAiResponse['tags']>)
        : null
    const tags = tagsByCategory
      ? ([
          tagsByCategory.drink,
          tagsByCategory.purpose,
          tagsByCategory.store_type,
          tagsByCategory.mood,
          tagsByCategory.gender,
          tagsByCategory.age_group,
          tagsByCategory.interaction,
        ] as const)
          .map((tag) => normalizeLocalizedText(tag))
          .map((tag) => ({
            en: cleanText(tag.en),
            ja: cleanText(tag.ja),
            ko: cleanText(tag.ko),
          }))
          .filter((tag) => tag.en || tag.ja || tag.ko)
          .filter((tag) => cleanText(tag.ko) !== '이자카야')
          .slice(0, 7)
      : []

    const ratingValueRaw = parsed.rating?.value
    const ratingValue =
      typeof ratingValueRaw === 'number' && Number.isFinite(ratingValueRaw)
        ? Math.max(0, Math.min(5, Math.round(ratingValueRaw * 10) / 10))
        : null

    const ratingConfidence = clamp01(parsed.rating?.confidence_score)
    const ratingReason = normalizeLocalizedText(parsed.rating?.reason)

    return {
      is_izakaya: parsed.is_izakaya === true,
      is_izakaya_confidence_score: clamp01(parsed.is_izakaya_confidence_score),
      is_izakaya_reason_en: cleanText(parsed.is_izakaya_reason_en),
      tags,
      rating: {
        value: ratingValue,
        confidence_score: ratingConfidence,
        reason: ratingReason,
      },
      notice: normalizeLocalizedText(parsed.notice),
      descript: normalizeLocalizedText(parsed.descript),
      sub_descript: normalizeLocalizedText(parsed.sub_descript),
      summary: normalizeLocalizedText(parsed.summary),
    }
  }
}

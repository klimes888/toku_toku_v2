'use server'

import { z } from 'zod'

import type {
  FeatureSurveyDefinition,
  FeatureSurveyQuestion,
  FeatureSurveyResponse,
} from '@/payload-types'
import { fetchCMSApi } from '@/lib/fetchApi'

type Id = string | number

export type SurveyLookupInput = {
  surveyId?: Id | null
  surveyKey?: string | null
  surveyType?: string | null
  type?: string | null
}

export type SurveyDefinitionWithQuestions = FeatureSurveyDefinition & {
  questions: FeatureSurveyQuestion[]
}

export type SurveyStateResult =
  | {
      ok: true
      answered: boolean
      profile_id: Id | null
      response: FeatureSurveyResponse | null
      survey: SurveyDefinitionWithQuestions | null
    }
  | { ok: false; error: string }

export type SurveyWriteActionResult =
  | {
      ok: true
      answered: boolean
      response: FeatureSurveyResponse
      survey: FeatureSurveyDefinition | null
    }
  | { ok: false; error: string }

const surveyLookupSchema = z.object({
  surveyId: z.union([z.string(), z.number()]).optional().nullable(),
  surveyKey: z.string().trim().optional().nullable(),
  surveyType: z.string().trim().optional().nullable(),
  type: z.string().trim().optional().nullable(),
})

const surveyWriteSchema = surveyLookupSchema.extend({
  action: z.enum(['save', 'status', 'upsert']).optional(),
  answers: z.array(z.unknown()).optional().nullable(),
  locale: z.enum(['ko', 'ja', 'en']).optional().nullable(),
  presented_questions: z.array(z.unknown()).optional().nullable(),
  source: z
    .enum([
      'signup',
      'onboarding_gate',
      'preference_prompt',
      'profile_edit',
      'post_visit',
      'recommendation_feedback',
      'admin',
      'system',
    ])
    .optional()
    .nullable(),
  status: z.enum(['in_progress', 'completed', 'skipped']).optional().nullable(),
})

function firstErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message || '요청이 올바르지 않습니다.'
}

function toQueryValue(value: Id | null | undefined) {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value)
  }
  return ''
}

function buildLookupParams(input: SurveyLookupInput) {
  const params = new URLSearchParams()
  const surveyId = toQueryValue(input.surveyId)
  const surveyKey = input.surveyKey?.trim()
  const surveyType = input.surveyType?.trim()
  const type = input.type?.trim()

  if (surveyId) params.set('survey_id', surveyId)
  if (surveyKey) params.set('survey_key', surveyKey)
  if (surveyType) params.set('survey_type', surveyType)
  if (type) params.set('type', type)

  return params
}

async function safeReadJSON(res: Response): Promise<any | null> {
  const ct = res.headers.get('content-type') || ''
  if (!ct.includes('application/json')) return null
  try {
    return await res.json()
  } catch {
    return null
  }
}

function extractErrorMessage(body: any, fallback: string) {
  const message =
    typeof body?.error === 'string'
      ? body.error
      : typeof body?.message === 'string'
        ? body.message
        : ''
  return message || fallback
}

async function fetchSurveyEndpoint(
  path: string,
  options?: RequestInit,
): Promise<Response> {
  return fetchCMSApi(`surveys/current${path}`, {
    cache: 'no-store',
    ...options,
  })
}

export async function getCurrentSurveyAction(
  input: SurveyLookupInput = {},
): Promise<SurveyStateResult> {
  const parsed = surveyLookupSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: firstErrorMessage(parsed.error) }
  }

  try {
    const query = buildLookupParams(parsed.data).toString()
    const response = await fetchSurveyEndpoint(
      query ? `?${query}` : '',
      {
        method: 'GET',
      },
    )

    const body = await safeReadJSON(response)
    if (!response.ok || !body?.ok) {
      return {
        ok: false,
        error: extractErrorMessage(
          body,
          `설문 상태를 불러오지 못했습니다. (${response.status})`,
        ),
      }
    }

    return {
      ok: true,
      answered: Boolean(body.answered),
      profile_id: body.profile_id,
      response: body.response ?? null,
      survey: body.survey ?? null,
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `서버에 연결할 수 없습니다: ${error.message}`
          : '서버에 연결할 수 없습니다.',
    }
  }
}

export async function saveSurveyResponseAction(
  input: SurveyLookupInput & {
    answers: unknown[]
    locale?: 'ko' | 'ja' | 'en'
    presentedQuestions?: unknown[]
    source?: FeatureSurveyResponse['source']
    status?: FeatureSurveyResponse['status']
  },
): Promise<SurveyWriteActionResult> {
  const parsed = surveyWriteSchema.safeParse({
    ...input,
    presented_questions: input.presentedQuestions ?? null,
  })
  if (!parsed.success) {
    return { ok: false, error: firstErrorMessage(parsed.error) }
  }

  try {
    const response = await fetchSurveyEndpoint('', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        ...parsed.data,
        presented_questions: input.presentedQuestions ?? null,
      }),
    })

    const body = await safeReadJSON(response)
    if (!response.ok || !body?.ok) {
      return {
        ok: false,
        error: extractErrorMessage(
          body,
          `설문 응답을 저장하지 못했습니다. (${response.status})`,
        ),
      }
    }

    return {
      ok: true,
      answered: Boolean(body.answered),
      response: body.response,
      survey: body.survey ?? null,
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `서버에 연결할 수 없습니다: ${error.message}`
          : '서버에 연결할 수 없습니다.',
    }
  }
}

export async function updateSurveyResponseStatusAction(
  input: SurveyLookupInput & {
    status: 'in_progress' | 'completed' | 'skipped'
    locale?: 'ko' | 'ja' | 'en'
    source?: FeatureSurveyResponse['source']
  },
): Promise<SurveyWriteActionResult> {
  const parsed = surveyWriteSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: firstErrorMessage(parsed.error) }
  }

  try {
    const response = await fetchSurveyEndpoint('', {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(parsed.data),
    })

    const body = await safeReadJSON(response)
    if (!response.ok || !body?.ok) {
      return {
        ok: false,
        error: extractErrorMessage(
          body,
          `설문 상태를 수정하지 못했습니다. (${response.status})`,
        ),
      }
    }

    return {
      ok: true,
      answered: Boolean(body.answered),
      response: body.response,
      survey: body.survey ?? null,
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `서버에 연결할 수 없습니다: ${error.message}`
          : '서버에 연결할 수 없습니다.',
    }
  }
}

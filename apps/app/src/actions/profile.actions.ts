'use server'

import { z } from 'zod'

import { fetchCMSApi } from '@/lib/fetchApi'

const mbtiTypeSchema = z.enum([
  'unknown',
  'INTJ',
  'INTP',
  'ENTJ',
  'ENTP',
  'INFJ',
  'INFP',
  'ENFJ',
  'ENFP',
  'ISTJ',
  'ISFJ',
  'ESTJ',
  'ESFJ',
  'ISTP',
  'ISFP',
  'ESTP',
  'ESFP',
])

const mbtiVariantSchema = z.enum(['unknown', 'A', 'T'])

const mbtiAxesSchema = z.object({
  introversion: z.number().min(0).max(100),
  extraversion: z.number().min(0).max(100),
  intuition: z.number().min(0).max(100),
  sensing: z.number().min(0).max(100),
  thinking: z.number().min(0).max(100),
  feeling: z.number().min(0).max(100),
  perceiving: z.number().min(0).max(100),
  judging: z.number().min(0).max(100),
  assertive: z.number().min(0).max(100),
  turbulent: z.number().min(0).max(100),
})

const preferenceCardSchema = z.object({
  id: z.string().trim().min(1),
  type: z.string().trim().min(1),
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
  score: z.number().min(0).max(10),
  confidence: z.number().min(0).max(1),
  active: z.boolean(),
})

const updateProfileSchema = z.object({
  mbti_type: mbtiTypeSchema,
  mbti_variant: mbtiVariantSchema,
  mbti_axes: mbtiAxesSchema,
  mbti_source: z.enum(['user', 'survey', 'inferred']).default('user'),
  preference_cards: z.array(preferenceCardSchema),
})

export type ProfilePreferenceCard = z.infer<typeof preferenceCardSchema>
export type ProfileMbtiAxes = z.infer<typeof mbtiAxesSchema>
export type ProfileMbtiType = z.infer<typeof mbtiTypeSchema>
export type ProfileMbtiVariant = z.infer<typeof mbtiVariantSchema>

export type MyProfile = {
  id?: string | number
  country?: string | null
  languagePreference?: string | null
  mbti_axes?: Partial<ProfileMbtiAxes> | null
  mbti_source?: string | null
  mbti_type?: ProfileMbtiType | null
  mbti_updated_at?: string | null
  mbti_variant?: ProfileMbtiVariant | null
  nickname?: string | null
  preference_cards?: ProfilePreferenceCard[] | null
  visibility?: string | null
}

export type ProfileActionResult =
  | { ok: true; profile: MyProfile }
  | { ok: false; error: string }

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
  return (
    (typeof body?.error === 'string' && body.error) ||
    (typeof body?.message === 'string' && body.message) ||
    fallback
  )
}

function firstErrorMessage(error: z.ZodError): string {
  return error.issues[0]?.message || '요청이 올바르지 않습니다.'
}

export async function getMyProfileAction(): Promise<ProfileActionResult> {
  try {
    const response = await fetchCMSApi('/profiles/me', {
      method: 'GET',
      cache: 'no-store',
    })
    const body = await safeReadJSON(response)

    if (!response.ok || !body?.ok) {
      return {
        ok: false,
        error: extractErrorMessage(
          body,
          `프로필을 불러오지 못했습니다. (${response.status})`,
        ),
      }
    }

    return { ok: true, profile: body.profile as MyProfile }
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

export async function updateMyProfileAction(
  input: z.input<typeof updateProfileSchema>,
): Promise<ProfileActionResult> {
  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: firstErrorMessage(parsed.error) }
  }

  try {
    const response = await fetchCMSApi('/profiles/me', {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
      },
      cache: 'no-store',
      body: JSON.stringify({
        ...parsed.data,
        mbti_updated_at: new Date().toISOString(),
      }),
    })
    const body = await safeReadJSON(response)

    if (!response.ok || !body?.ok) {
      return {
        ok: false,
        error: extractErrorMessage(
          body,
          `프로필을 저장하지 못했습니다. (${response.status})`,
        ),
      }
    }

    return { ok: true, profile: body.profile as MyProfile }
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

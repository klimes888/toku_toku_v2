'use server'

import { z } from 'zod'

import { fetchCMSApi } from '@/lib/fetchApi'

const signupSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  password: z.string().min(8),
  agree: z.boolean(),
})

export type SignupActionInput = z.infer<typeof signupSchema>

export type SignupActionResult =
  | {
      ok: true
      email: string
      expiresAt: string
    }
  | {
      ok: false
      message: string
    }

export type SignupVerifyActionResult =
  | {
      ok: true
      email: string
    }
  | {
      ok: false
      message: string
    }

async function readErrorMessage(response: Response): Promise<string | null> {
  try {
    const text = await response.text()
    if (!text) return null

    try {
      const parsed = JSON.parse(text) as { message?: unknown }
      if (typeof parsed.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim()
      }
    } catch {
      //
    }

    return text.trim() || null
  } catch {
    return null
  }
}

export async function signupAction(
  input: SignupActionInput,
): Promise<SignupActionResult> {
  const parsed = signupSchema.safeParse(input)

  if (!parsed.success) {
    return {
      ok: false,
      message: '입력값을 다시 확인해 주세요.',
    }
  }

  try {
    const response = await fetchCMSApi('users/signup', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(parsed.data),
    })

    if (!response.ok) {
      return {
        ok: false,
        message:
          (await readErrorMessage(response)) ??
          '회원가입 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      }
    }

    const data = (await response.json().catch(() => null)) as
      | { email?: string; expiresAt?: string }
      | null

    return {
      ok: true,
      email: data?.email ?? parsed.data.email,
      expiresAt: data?.expiresAt ?? new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : '회원가입 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    }
  }
}

export async function verifySignupTokenAction(
  token: string,
): Promise<SignupVerifyActionResult> {
  const cleanedToken = token.trim()

  if (!cleanedToken) {
    return {
      ok: false,
      message: '토큰이 필요합니다.',
    }
  }

  try {
    const response = await fetchCMSApi(`users/signup/verify?token=${encodeURIComponent(cleanedToken)}`, {
      method: 'GET',
    })

    if (!response.ok) {
      return {
        ok: false,
        message:
          (await readErrorMessage(response)) ??
          '토큰 인증에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      }
    }

    const data = (await response.json().catch(() => null)) as
      | { email?: string }
      | null

    return {
      ok: true,
      email: data?.email ?? '',
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : '토큰 인증에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    }
  }
}

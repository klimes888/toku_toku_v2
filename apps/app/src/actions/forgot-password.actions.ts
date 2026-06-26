'use server'

import { z } from 'zod'

import {
  ERROR_CODES,
  getErrorMeta,
  resolveErrorCode,
  type ErrorCode,
} from '@repo/shared/errors'
import { fetchCMSApi } from '@/lib/fetchApi'

const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
})

const resetPasswordSchema = z.object({
  token: z.string().trim().min(1),
  password: z.string().min(8),
  passwordConfirm: z.string().min(8),
})

export type ForgotPasswordActionResult =
  | { ok: true; email: string; expiresAt: string }
  | { ok: false; message: string; code?: ErrorCode }

export type ForgotPasswordVerifyResult =
  | { ok: true; email: string }
  | { ok: false; message: string; code?: ErrorCode }

export type ResetPasswordResult =
  | { ok: true; email: string }
  | { ok: false; message: string; code?: ErrorCode }

async function readErrorPayload(
  response: Response,
): Promise<{ message: string | null; code?: ErrorCode } | null> {
  try {
    const text = await response.text()
    if (!text) return null
    try {
      const parsed = JSON.parse(text) as { code?: unknown; message?: unknown }
      const message =
        typeof parsed.message === 'string' && parsed.message.trim()
          ? parsed.message.trim()
          : null
      const code =
        typeof parsed.code === 'string'
          ? resolveErrorCode({ code: parsed.code })
          : undefined
      return { message, code }
    } catch {
      return { message: text.trim() || null }
    }
  } catch {
    return null
  }
}

function extractPayloadErrorCode(body: any): ErrorCode | undefined {
  const code = typeof body?.code === 'string' ? body.code : null
  return code && resolveErrorCode({ code }) !== ERROR_CODES.UNKNOWN
    ? (code as ErrorCode)
    : undefined
}

function getErrorMessage(code: ErrorCode): string {
  return getErrorMeta(code).description || '요청 처리에 실패했습니다.'
}

export async function forgotPasswordAction(input: {
  email: string
}): Promise<ForgotPasswordActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      message: '이메일을 다시 확인해 주세요.',
      code: ERROR_CODES.VALIDATION_FAILED,
    }
  }

  try {
    const response = await fetchCMSApi('users/forgot-password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(parsed.data),
    })

    if (!response.ok) {
      const errorPayload = await readErrorPayload(response)
      const code =
        errorPayload?.code ??
        resolveErrorCode({
          status: response.status,
          message: errorPayload?.message,
        })
      return {
        ok: false,
        message: errorPayload?.message ?? getErrorMessage(code),
        code,
      }
    }

    const data = (await response.json().catch(() => null)) as {
      email?: string
      expiresAt?: string
    } | null

    return {
      ok: true,
      email: data?.email ?? parsed.data.email,
      expiresAt:
        data?.expiresAt ?? new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : '비밀번호 재설정 요청에 실패했습니다.',
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    }
  }
}

export async function verifyForgotPasswordTokenAction(
  token: string,
): Promise<ForgotPasswordVerifyResult> {
  const cleanedToken = token.trim()
  if (!cleanedToken) {
    return {
      ok: false,
      message: '토큰이 필요합니다.',
      code: ERROR_CODES.FORGOT_PASSWORD_TOKEN_REQUIRED,
    }
  }

  try {
    const response = await fetchCMSApi(
      `users/forgot-password/verify?token=${encodeURIComponent(cleanedToken)}`,
      { method: 'GET' },
    )

    if (!response.ok) {
      const errorPayload = await readErrorPayload(response)
      const code =
        errorPayload?.code ??
        resolveErrorCode({
          status: response.status,
          message: errorPayload?.message,
        })
      return {
        ok: false,
        message: errorPayload?.message ?? getErrorMessage(code),
        code,
      }
    }

    const data = (await response.json().catch(() => null)) as {
      email?: string
    } | null
    return { ok: true, email: data?.email ?? '' }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : '토큰 확인에 실패했습니다.',
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    }
  }
}

export async function resetForgotPasswordAction(input: {
  token: string
  password: string
  passwordConfirm: string
}): Promise<ResetPasswordResult> {
  const parsed = resetPasswordSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      message: '비밀번호를 다시 확인해 주세요.',
      code: ERROR_CODES.VALIDATION_FAILED,
    }
  }

  if (parsed.data.password !== parsed.data.passwordConfirm) {
    return {
      ok: false,
      message: '비밀번호가 일치하지 않습니다.',
      code: ERROR_CODES.VALIDATION_FAILED,
    }
  }

  try {
    const response = await fetchCMSApi('users/forgot-password/reset', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        token: parsed.data.token,
        password: parsed.data.password,
      }),
    })

    if (!response.ok) {
      const errorPayload = await readErrorPayload(response)
      const code =
        errorPayload?.code ??
        resolveErrorCode({
          status: response.status,
          message: errorPayload?.message,
        })
      return {
        ok: false,
        message: errorPayload?.message ?? getErrorMessage(code),
        code,
      }
    }

    const data = (await response.json().catch(() => null)) as {
      email?: string
    } | null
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
          : '비밀번호 재설정에 실패했습니다.',
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    }
  }
}

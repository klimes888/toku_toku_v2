'use server'

import { cookies } from 'next/headers'
import { z } from 'zod'

import {
  ERROR_CODES,
  getErrorMeta,
  resolveErrorCode,
  type ErrorCode,
} from '@repo/shared/errors'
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
      code?: ErrorCode
    }

export type SignupVerifyActionResult =
  | {
      ok: true
      email: string
    }
  | {
      ok: false
      message: string
      code?: ErrorCode
    }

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
      //
    }

    return { message: text.trim() || null }
  } catch {
    return null
  }
}

function extractSetCookieHeaders(res: Response): string[] {
  const anyHeaders = res.headers as any
  const getSetCookie = anyHeaders?.getSetCookie
  if (typeof getSetCookie === 'function') return getSetCookie.call(res.headers)
  const single = res.headers.get('set-cookie')
  return single ? [single] : []
}

function parseSetCookie(header: string): {
  name: string
  value: string
  attrs: Record<string, string | true>
} | null {
  const parts = header
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
  const [nameValue, ...attrParts] = parts
  if (!nameValue) return null
  const eq = nameValue.indexOf('=')
  if (eq <= 0) return null
  const name = nameValue.slice(0, eq).trim()
  const value = nameValue.slice(eq + 1)
  const attrs: Record<string, string | true> = {}
  for (const raw of attrParts) {
    const i = raw.indexOf('=')
    if (i === -1) {
      attrs[raw.toLowerCase()] = true
    } else {
      const k = raw.slice(0, i).trim().toLowerCase()
      const v = raw.slice(i + 1).trim()
      attrs[k] = v
    }
  }
  return { name, value, attrs }
}

async function applySetCookiesToResponse(
  setCookieHeaders: string[],
): Promise<void> {
  const store = (await cookies()) as any
  for (const header of setCookieHeaders) {
    const parsed = parseSetCookie(header)
    if (!parsed) continue
    const attrs = parsed.attrs

    const sameSiteRaw = attrs['samesite']
    const sameSite =
      typeof sameSiteRaw === 'string'
        ? sameSiteRaw.toLowerCase() === 'strict'
          ? 'strict'
          : sameSiteRaw.toLowerCase() === 'none'
            ? 'none'
            : 'lax'
        : undefined

    const maxAgeRaw = attrs['max-age']
    const maxAge =
      typeof maxAgeRaw === 'string' && /^\d+$/.test(maxAgeRaw)
        ? Number.parseInt(maxAgeRaw, 10)
        : undefined

    const expiresRaw = attrs['expires']
    const expires =
      typeof expiresRaw === 'string' ? new Date(expiresRaw) : undefined

    store.set(parsed.name, parsed.value, {
      httpOnly: Boolean(attrs['httponly']),
      secure: Boolean(attrs['secure']),
      sameSite,
      path: typeof attrs['path'] === 'string' ? attrs['path'] : '/',
      domain: typeof attrs['domain'] === 'string' ? attrs['domain'] : undefined,
      maxAge,
      expires,
    })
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
      const errorPayload = await readErrorPayload(response)
      const code =
        errorPayload?.code ??
        resolveErrorCode({
          status: response.status,
          message: errorPayload?.message,
        })
      const meta = getErrorMeta(code)
      return {
        ok: false,
        message:
          errorPayload?.message ??
          meta.description ??
          '회원가입 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.',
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
          : '회원가입 요청에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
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
      code: ERROR_CODES.SIGNUP_TOKEN_REQUIRED,
    }
  }

  try {
    const response = await fetchCMSApi(
      `users/signup/verify?token=${encodeURIComponent(cleanedToken)}`,
      {
        method: 'GET',
      },
    )

    if (!response.ok) {
      const errorPayload = await readErrorPayload(response)
      const code =
        errorPayload?.code ??
        resolveErrorCode({
          status: response.status,
          message: errorPayload?.message,
        })
      const meta = getErrorMeta(code)
      return {
        ok: false,
        message:
          errorPayload?.message ??
          meta.description ??
          '토큰 인증에 실패했습니다. 잠시 후 다시 시도해 주세요.',
        code,
      }
    }

    const data = (await response.json().catch(() => null)) as {
      email?: string
    } | null

    const setCookieHeaders = extractSetCookieHeaders(response)
    if (setCookieHeaders.length) {
      await applySetCookiesToResponse(setCookieHeaders)
    }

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
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    }
  }
}

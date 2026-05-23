'use server'

import { cookies } from 'next/headers'
import { z } from 'zod'

export type LoginActionInput = {
  email: string
  password: string
  remember: boolean
}

export type AuthActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

const loginSchema = z.object({
  // UI field is `email`, but server supports both email and username.
  email: z.string().trim().min(1, '이메일 또는 아이디를 입력해주세요.'),
  password: z.string().min(8, '비밀번호는 8자 이상이어야 합니다.'),
  remember: z.boolean(),
})

function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  return error.flatten().fieldErrors as Record<string, string[]>
}

function firstErrorMessage(error: z.ZodError): string {
  const first = error.issues[0]
  return first?.message || '요청이 올바르지 않습니다.'
}

function getServerURL(): string {
  return (
    process.env.NEXT_PUBLIC_SERVER_URL ||
    process.env.SERVER_URL ||
    'http://localhost:8000'
  )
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

async function safeReadJSON(res: Response): Promise<any | null> {
  const ct = res.headers.get('content-type') || ''
  if (!ct.includes('application/json')) return null
  try {
    return await res.json()
  } catch {
    return null
  }
}

function extractPayloadErrorMessage(body: any): string | null {
  // Common Payload error shapes:
  // - { errors: [{ message }] }
  // - { message }
  const msg = typeof body?.message === 'string' ? body.message : null
  const errors = Array.isArray(body?.errors) ? body.errors : null
  const first = errors?.[0]
  const firstMsg = typeof first?.message === 'string' ? first.message : null
  return firstMsg || msg
}

export async function loginAction(
  input: LoginActionInput,
): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: firstErrorMessage(parsed.error),
      fieldErrors: toFieldErrors(parsed.error),
    }
  }

  const serverURL = getServerURL()
  const identifier = parsed.data.email.trim()
  const loginBody = identifier.includes('@')
    ? { email: identifier.toLowerCase(), password: parsed.data.password }
    : { username: identifier, password: parsed.data.password }

  let res: Response
  try {
    res = await fetch(`${serverURL}/api/users/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(loginBody),
      cache: 'no-store',
    })
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `서버에 연결할 수 없습니다: ${error.message}`
          : '서버에 연결할 수 없습니다.',
    }
  }

  const setCookieHeaders = extractSetCookieHeaders(res)
  if (setCookieHeaders.length) applySetCookiesToResponse(setCookieHeaders)

  if (!res.ok) {
    const body = await safeReadJSON(res)
    const message =
      extractPayloadErrorMessage(body) ||
      (res.status === 401
        ? '이메일/아이디 또는 비밀번호가 올바르지 않습니다.'
        : `로그인에 실패했습니다. (${res.status})`)
    return { ok: false, error: message }
  }

  return { ok: true }
}

export async function logoutAction(): Promise<AuthActionResult> {
  const serverURL = getServerURL()
  const cookieHeader = (await cookies()).toString()

  let res: Response
  try {
    res = await fetch(`${serverURL}/api/users/logout`, {
      method: 'POST',
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
      cache: 'no-store',
    })
  } catch (error) {
    // Even if server is down, clear client cookies best-effort by expiring any
    // cookie names that match Payload defaults we might have received.
    return {
      ok: false,
      error:
        error instanceof Error
          ? `서버에 연결할 수 없습니다: ${error.message}`
          : '서버에 연결할 수 없습니다.',
    }
  }

  const setCookieHeaders = extractSetCookieHeaders(res)
  if (setCookieHeaders.length) applySetCookiesToResponse(setCookieHeaders)

  if (!res.ok) {
    const body = await safeReadJSON(res)
    const message =
      extractPayloadErrorMessage(body) ||
      `로그아웃에 실패했습니다. (${res.status})`
    return { ok: false, error: message }
  }
  return { ok: true }
}

export type MeResult =
  | { ok: true; user: unknown }
  | { ok: false; error?: string }

export async function getMeAction(): Promise<MeResult> {
  const serverURL = getServerURL()
  const cookieHeader = (await cookies()).toString()

  let res: Response
  try {
    res = await fetch(`${serverURL}/api/users/me`, {
      method: 'GET',
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
      cache: 'no-store',
    })
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `서버에 연결할 수 없습니다: ${error.message}`
          : '서버에 연결할 수 없습니다.',
    }
  }

  const setCookieHeaders = extractSetCookieHeaders(res)
  if (setCookieHeaders.length) applySetCookiesToResponse(setCookieHeaders)

  if (!res.ok) return { ok: false }
  const body = await safeReadJSON(res)
  const user = body?.user ?? body
  return { ok: true, user }
}

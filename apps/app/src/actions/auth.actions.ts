'use server'

import { cookies } from 'next/headers'
import { z } from 'zod'

const AUTH_COOKIE_NAME = 'toku_auth'

export type LoginActionInput = {
  email: string
  password: string
  remember: boolean
}

export type AuthActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> }

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('이메일 형식이 올바르지 않습니다.'),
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

export async function loginAction(input: LoginActionInput): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: firstErrorMessage(parsed.error),
      fieldErrors: toFieldErrors(parsed.error),
    }
  }

  // TODO: replace with real auth backend call.
  // For now, persist minimal identity for demo flows.
  const payload = JSON.stringify({
    email: parsed.data.email,
    ts: Date.now(),
  })

  // `cookies()` is context-aware. In Server Actions it supports mutation, but the
  // type surface can be readonly depending on Next.js typings.
  const cookieStore = (await cookies()) as any
  cookieStore.set(AUTH_COOKIE_NAME, payload, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(parsed.data.remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  })

  return { ok: true }
}

export async function logoutAction(): Promise<AuthActionResult> {
  const cookieStore = (await cookies()) as any
  cookieStore.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return { ok: true }
}

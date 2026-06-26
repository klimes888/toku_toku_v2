import type { Endpoint } from 'payload'

import {
  createErrorPayload,
  ERROR_CODES,
} from '@repo/shared/errors'

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function jsonError(
  code: (typeof ERROR_CODES)[keyof typeof ERROR_CODES],
  status: number,
  message?: string,
) {
  return Response.json(createErrorPayload(code, message), { status })
}

type LoginBody = {
  email?: string
  username?: string
  password?: string
  remember?: boolean
}

export const publicLoginEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/login',
  method: 'post',
  handler: async (req) => {
    const body = (await (req as Request).json().catch(() => null)) as
      | LoginBody
      | null
    const identifier = readText(body?.email || body?.username)
    const password = readText(body?.password)

    if (!identifier || !password) {
      return jsonError(
        ERROR_CODES.VALIDATION_FAILED,
        400,
        '이메일 또는 아이디와 비밀번호를 입력해 주세요.',
      )
    }

    const lookup: any = identifier.includes('@')
      ? {
          email: {
            equals: identifier.toLowerCase(),
          },
        }
      : {
          username: {
            equals: identifier,
          },
        }

    const userResult = await req.payload.find({
      collection: 'users',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        or: [lookup],
      } as any,
    })

    const user = userResult.docs[0] as
      | { auth_provider?: string | null; google_sub?: string | null }
      | undefined

    if (
      user?.auth_provider === 'google' &&
      typeof user.google_sub === 'string' &&
      user.google_sub.trim()
    ) {
      return jsonError(
        ERROR_CODES.AUTH_GOOGLE_ACCOUNT_EXISTS,
        409,
        '구글 계정이 이미 존재합니다.',
      )
    }

    const loginPayload =
      typeof body?.username === 'string' && body.username.trim()
        ? {
            username: body.username.trim(),
            password,
          }
        : {
            email: identifier.toLowerCase(),
            password,
          }

    const upstream = await fetch(new URL('/api/users/login', req.url), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(loginPayload),
      cache: 'no-store',
    })

    return upstream
  },
}

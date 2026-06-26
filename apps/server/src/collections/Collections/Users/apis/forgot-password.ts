import { randomUUID } from 'node:crypto'

import type { Endpoint } from 'payload'

import {
  buildForgotPasswordEmailHTML,
  buildForgotPasswordEmailSubject,
} from '@/lib/email/forgot-password'
import {
  createErrorPayload,
  ERROR_CODES,
} from '@repo/shared/errors'

type ForgotPasswordBody = {
  email?: string
}

type ResetPasswordBody = {
  password?: string
  token?: string
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readTokenFromRequest(req: Request): string {
  const url = new URL(req.url)
  return url.searchParams.get('token')?.trim() || ''
}

function jsonError(
  code: (typeof ERROR_CODES)[keyof typeof ERROR_CODES],
  status: number,
  message?: string,
) {
  return Response.json(createErrorPayload(code, message), { status })
}

export const publicForgotPasswordEndpoint: Omit<Endpoint, 'root'> = {
  path: '/forgot-password',
  method: 'post',
  handler: async (req) => {
    const body = (await (req as Request).json().catch(() => null)) as
      | ForgotPasswordBody
      | null
    const email = readText(body?.email).toLowerCase()

    if (!email) {
      return jsonError(
        ERROR_CODES.VALIDATION_FAILED,
        400,
        '이메일을 입력해 주세요.',
      )
    }

    const userResult = await req.payload.find({
      collection: 'users',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        email: {
          equals: email,
        },
      },
    })

    const user = userResult.docs[0]

    if (!user) {
      return Response.json(
        {
          ok: true,
          email,
          expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        },
        { status: 200 },
      )
    }

    const userId = typeof user.id === 'number' ? user.id : Number(user.id)
    const token = randomUUID()
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()

    let createdTokenId: number | null = null

    try {
      const createdToken = await req.payload.create({
        collection: 'auth-tokens',
        data: {
          type: 'password_reset',
          purpose: 'forgot_password',
          email,
          user: userId,
          token,
          expiresAt,
        },
        draft: false,
        overrideAccess: true,
        req,
      })

      createdTokenId =
        typeof createdToken.id === 'number'
          ? createdToken.id
          : Number(createdToken.id)

      const sendEmail = (req.payload as {
        sendEmail?: (args: {
          html?: string
          subject: string
          to: string
        }) => Promise<void>
      }).sendEmail

      if (!sendEmail) {
        if (createdTokenId != null) {
          await req.payload.delete({
            collection: 'auth-tokens',
            id: createdTokenId,
            overrideAccess: true,
            req,
          }).catch(() => undefined)
        }
        return jsonError(
          ERROR_CODES.FORGOT_PASSWORD_EMAIL_SEND_FAILED,
          500,
          '메일 전송 기능을 사용할 수 없습니다.',
        )
      }

      await sendEmail({
        to: email,
        subject: buildForgotPasswordEmailSubject(),
        html: buildForgotPasswordEmailHTML({
          token,
          user: {
            email,
            name:
              typeof user.username === 'string' && user.username.trim()
                ? user.username.trim()
                : null,
          },
        }),
      })

      return Response.json(
        {
          ok: true,
          email,
          expiresAt,
        },
        { status: 201 },
      )
    } catch (error) {
      if (createdTokenId != null) {
        await req.payload.delete({
          collection: 'auth-tokens',
          id: createdTokenId,
          overrideAccess: true,
          req,
        }).catch(() => undefined)
      }

      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_EMAIL_SEND_FAILED,
        500,
        error instanceof Error ? error.message : '재설정 메일 전송에 실패했습니다.',
      )
    }
  },
}

export const publicForgotPasswordVerifyEndpoint: Omit<Endpoint, 'root'> = {
  path: '/forgot-password/verify',
  method: 'get',
  handler: async (req) => {
    const token = readTokenFromRequest(req as Request)

    if (!token) {
      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_TOKEN_REQUIRED,
        400,
        '토큰이 필요합니다.',
      )
    }

    const tokenResult = await req.payload.find({
      collection: 'auth-tokens',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        and: [
          {
            token: {
              equals: token,
            },
          },
          {
            type: {
              equals: 'password_reset',
            },
          },
          {
            purpose: {
              equals: 'forgot_password',
            },
          },
        ],
      },
    })

    const authToken = tokenResult.docs[0]
    if (!authToken) {
      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_TOKEN_INVALID,
        404,
        '유효하지 않은 토큰입니다.',
      )
    }

    if (authToken.usedAt) {
      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_TOKEN_USED,
        409,
        '이미 사용된 토큰입니다.',
      )
    }

    if (new Date(authToken.expiresAt).getTime() < Date.now()) {
      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_TOKEN_EXPIRED,
        410,
        '토큰이 만료되었습니다.',
      )
    }

    return Response.json(
      {
        ok: true,
        email: authToken.email,
      },
      { status: 200 },
    )
  },
}

export const publicForgotPasswordResetEndpoint: Omit<Endpoint, 'root'> = {
  path: '/forgot-password/reset',
  method: 'post',
  handler: async (req) => {
    const body = (await (req as Request).json().catch(() => null)) as
      | ResetPasswordBody
      | null
    const password = readText(body?.password)
    const token = readText(body?.token) || readTokenFromRequest(req as Request)

    if (!token) {
      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_TOKEN_REQUIRED,
        400,
        '토큰이 필요합니다.',
      )
    }

    if (!password || password.length < 8) {
      return jsonError(
        ERROR_CODES.VALIDATION_FAILED,
        400,
        '비밀번호를 다시 확인해 주세요.',
      )
    }

    try {
      const tokenResult = await req.payload.find({
        collection: 'auth-tokens',
        depth: 0,
        limit: 1,
        pagination: false,
        overrideAccess: true,
        req,
        where: {
          and: [
            {
              token: {
                equals: token,
              },
            },
            {
              type: {
                equals: 'password_reset',
              },
            },
            {
              purpose: {
                equals: 'forgot_password',
              },
            },
          ],
        },
      })

      const authToken = tokenResult.docs[0]
      if (!authToken) {
        return jsonError(
          ERROR_CODES.FORGOT_PASSWORD_TOKEN_INVALID,
          404,
          '유효하지 않은 토큰입니다.',
        )
      }

      if (authToken.usedAt) {
        return jsonError(
          ERROR_CODES.FORGOT_PASSWORD_TOKEN_USED,
          409,
          '이미 사용된 토큰입니다.',
        )
      }

      if (new Date(authToken.expiresAt).getTime() < Date.now()) {
        return jsonError(
          ERROR_CODES.FORGOT_PASSWORD_TOKEN_EXPIRED,
          410,
          '토큰이 만료되었습니다.',
        )
      }

      const userId =
        typeof authToken.user === 'object' && authToken.user !== null
          ? authToken.user.id
          : authToken.user

      const user = await req.payload.findByID({
        collection: 'users',
        id: userId,
        depth: 0,
        overrideAccess: true,
        req,
      })

      if (!user) {
        return jsonError(
          ERROR_CODES.FORGOT_PASSWORD_USER_NOT_FOUND,
          404,
          '사용자를 찾을 수 없습니다.',
        )
      }

      await req.payload.update({
        collection: 'users',
        id: user.id,
        data: {
          password,
        },
        depth: 0,
        overrideAccess: true,
        req,
      })

      await req.payload.update({
        collection: 'auth-tokens',
        id: authToken.id,
        data: {
          usedAt: new Date().toISOString(),
        },
        depth: 0,
        overrideAccess: true,
        req,
      })

      return Response.json(
        {
          ok: true,
          email: authToken.email,
        },
        { status: 200 },
      )
    } catch (error) {
      return jsonError(
        ERROR_CODES.FORGOT_PASSWORD_RESET_FAILED,
        500,
        error instanceof Error ? error.message : '비밀번호 재설정에 실패했습니다.',
      )
    }
  },
}

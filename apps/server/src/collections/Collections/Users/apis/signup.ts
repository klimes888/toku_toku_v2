import { randomUUID } from 'node:crypto'
import { randomBytes } from 'node:crypto'

import type { Endpoint } from 'payload'
import { generatePayloadCookie, getFieldsToSign, jwtSign } from 'payload'

import {
  buildSignupVerificationEmailHTML,
  buildSignupVerificationEmailSubject,
} from '@/lib/email/signup-verification'
import {
  ERROR_CODES,
  createErrorPayload,
  resolveErrorCode,
} from '@repo/shared/errors'

type SignupBody = {
  agree?: boolean
  email?: string
  name?: string
  password?: string
}

type SignupVerifyResult = {
  email: string
  ok: true
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isTruthy(value: unknown): boolean {
  return value === true || value === 'true' || value === 1 || value === '1'
}

function readTokenFromRequest(req: Request): string {
  const url = new URL(req.url)
  return url.searchParams.get('token')?.trim() || ''
}

function buildRandomNickname(): string {
  return randomBytes(6).toString('hex')
}

function jsonError(
  code: (typeof ERROR_CODES)[keyof typeof ERROR_CODES],
  status: number,
  message?: string,
) {
  return Response.json(createErrorPayload(code, message), { status })
}

export const publicSignupEndpoint: Omit<Endpoint, 'root'> = {
  path: '/signup',
  method: 'post',
  handler: async (req) => {
    const body = (await (req as Request)
      .json()
      .catch(() => null)) as SignupBody | null
    const name = readText(body?.name)
    const email = readText(body?.email).toLowerCase()
    const password = readText(body?.password)
    const agree = isTruthy(body?.agree)

    if (!name || !email || !password) {
      return jsonError(
        ERROR_CODES.VALIDATION_FAILED,
        400,
        '아이디, 이메일, 비밀번호를 입력해 주세요.',
      )
    }

    if (!agree) {
      return jsonError(
        ERROR_CODES.SIGNUP_TERMS_REQUIRED,
        400,
        '이용약관 및 개인정보 처리방침에 동의해 주세요.',
      )
    }

    const existingUser = await req.payload.find({
      collection: 'users',
      depth: 0,
      limit: 1,
      pagination: false,
      overrideAccess: true,
      req,
      where: {
        or: [
          {
            email: {
              equals: email,
            },
          },
          {
            username: {
              equals: name,
            },
          },
        ],
      },
    })

    if (existingUser.docs.length > 0) {
      const existing = existingUser.docs[0] as
        | { email?: string; username?: string }
        | undefined
      const conflictCode =
        existing?.username === name
          ? ERROR_CODES.SIGNUP_USERNAME_CONFLICT
          : ERROR_CODES.SIGNUP_EMAIL_CONFLICT
      return jsonError(conflictCode, 409, '이미 가입 된 계정입니다.')
    }

    let createdUserId: number | null = null
    let createdProfileId: number | null = null
    let createdTokenId: number | null = null
    const token = randomUUID()
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()

    try {
      const createdUser = await req.payload.create({
        collection: 'users',
        data: {
          username: name,
          email,
          password,
          auth_provider: 'local',
          email_verified: false,
          account_type: 'consumer',
          account_status: 'active',
          membership_level: 'member',
        },
        draft: false,
        overrideAccess: true,
        req,
      })

      createdUserId =
        typeof createdUser.id === 'number'
          ? createdUser.id
          : Number(createdUser.id)

      const createdProfile = await req.payload.create({
        collection: 'profiles',
        data: {
          user: createdUserId,
          nickname: buildRandomNickname(),
        },
        draft: false,
        overrideAccess: true,
        req,
      })

      createdProfileId =
        typeof createdProfile.id === 'number'
          ? createdProfile.id
          : Number(createdProfile.id)

      const createdToken = await req.payload.create({
        collection: 'auth-tokens',
        data: {
          type: 'email_verification',
          purpose: 'signup_verification',
          email,
          user: createdUserId,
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

      const sendEmail = (
        req.payload as {
          sendEmail?: (args: {
            html?: string
            subject: string
            to: string
          }) => Promise<void>
        }
      ).sendEmail

      if (!sendEmail) {
        return jsonError(
          ERROR_CODES.SIGNUP_EMAIL_SEND_FAILED,
          500,
          '메일 전송 기능을 사용할 수 없습니다.',
        )
      }

      await sendEmail({
        to: email,
        subject: buildSignupVerificationEmailSubject(),
        html: buildSignupVerificationEmailHTML({
          token,
          user: {
            email,
            name,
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
        await req.payload
          .delete({
            collection: 'auth-tokens',
            id: createdTokenId,
            overrideAccess: true,
            req,
          })
          .catch(() => undefined)
      }
      if (createdProfileId != null) {
        await req.payload
          .delete({
            collection: 'profiles',
            id: createdProfileId,
            overrideAccess: true,
            req,
          })
          .catch(() => undefined)
      }
      if (createdUserId != null) {
        await req.payload
          .delete({
            collection: 'users',
            id: createdUserId,
            overrideAccess: true,
            req,
          })
          .catch(() => undefined)
      }

      const code = resolveErrorCode({
        message: error instanceof Error ? error.message : null,
        status: 500,
      })
      return jsonError(
        code === ERROR_CODES.UNKNOWN ? ERROR_CODES.INTERNAL_SERVER_ERROR : code,
        500,
        error instanceof Error
          ? error.message
          : '회원가입 요청 처리에 실패했습니다.',
      )
    }
  },
}

export const publicSignupVerifyEndpoint: Omit<Endpoint, 'root'> = {
  path: '/signup/verify',
  method: 'get',
  handler: async (req) => {
    const token = readTokenFromRequest(req as Request)

    if (!token) {
      return jsonError(
        ERROR_CODES.SIGNUP_TOKEN_REQUIRED,
        400,
        '토큰이 필요합니다.',
      )
    }

    const verifiedAt = new Date().toISOString()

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
              equals: 'email_verification',
            },
          },
          {
            purpose: {
              equals: 'signup_verification',
            },
          },
        ],
      },
    })

    const authToken = tokenResult.docs[0]

    if (!authToken) {
      return jsonError(
        ERROR_CODES.SIGNUP_TOKEN_INVALID,
        404,
        '유효하지 않은 토큰입니다.',
      )
    }

    if (authToken.usedAt) {
      return jsonError(
        ERROR_CODES.SIGNUP_TOKEN_USED,
        409,
        '이미 사용된 토큰입니다.',
      )
    }

    if (new Date(authToken.expiresAt).getTime() < Date.now()) {
      return jsonError(
        ERROR_CODES.SIGNUP_TOKEN_EXPIRED,
        410,
        '토큰이 만료되었습니다.',
      )
    }

    await req.payload.update({
      collection: 'auth-tokens',
      id: authToken.id,
      data: {
        usedAt: verifiedAt,
      },
      depth: 0,
      overrideAccess: true,
      req,
    })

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
        ERROR_CODES.SIGNUP_USER_NOT_FOUND,
        404,
        '사용자를 찾을 수 없습니다.',
      )
    }

    const collectionConfig = req.payload.collections.users.config
    const now = new Date()
    const sessionId = randomUUID()
    const sessionExpirationMs = collectionConfig.auth.tokenExpiration * 1000
    const sessionExpiresAt = new Date(now.getTime() + sessionExpirationMs)
    const currentSessions = Array.isArray(user.sessions) ? user.sessions : []
    const nextSessions = [
      ...currentSessions.filter(
        (session) => new Date(session.expiresAt).getTime() > now.getTime(),
      ),
      {
        id: sessionId,
        createdAt: now.toISOString(),
        expiresAt: sessionExpiresAt.toISOString(),
      },
    ]

    await req.payload.update({
      collection: 'users',
      id: user.id,
      data: {
        sessions: nextSessions,
      },
      depth: 0,
      overrideAccess: true,
      req,
    })

    const tokenFields = getFieldsToSign({
      collectionConfig,
      email: user.email ?? authToken.email,
      sid: sessionId,
      user: {
        ...(user as unknown as Record<string, unknown>),
        collection: 'users',
        _sid: sessionId,
      } as never,
    })
    const { token: sessionToken } = await jwtSign({
      fieldsToSign: tokenFields,
      secret: req.payload.secret,
      tokenExpiration: collectionConfig.auth.tokenExpiration,
    })
    const cookie = generatePayloadCookie({
      collectionAuthConfig: collectionConfig.auth,
      cookiePrefix: req.payload.config.cookiePrefix,
      token: sessionToken,
    })

    return Response.json(
      {
        ok: true,
        email: authToken.email,
      },
      {
        status: 200,
        headers: new Headers({
          'Set-Cookie': cookie,
        }),
      },
    )
  },
}

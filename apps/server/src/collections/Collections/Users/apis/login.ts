import { createHash, randomBytes, randomUUID } from 'node:crypto'

import type { Endpoint, PayloadRequest } from 'payload'
import { generatePayloadCookie, getFieldsToSign, jwtSign } from 'payload'

import { createErrorPayload, ERROR_CODES } from '@repo/shared/errors'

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

type GoogleOAuthUser = {
  sub?: string
  email?: string
  email_verified?: boolean
  name?: string
  picture?: string
}

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'

const GOOGLE_STATE_COOKIE = 'google_oauth_state'
const GOOGLE_VERIFIER_COOKIE = 'google_oauth_verifier'
const GOOGLE_RETURN_TO_COOKIE = 'google_oauth_return_to'

function getAppURL(): string {
  const configured = process.env.APP_URL?.trim() || 'http://localhost:4000'
  return configured.replace(/\/$/, '')
}

function getServerURL(req: PayloadRequest): string {
  const configured = process.env.SERVER_URL?.trim()
  if (configured) return configured.replace(/\/$/, '')

  const origin = typeof req.origin === 'string' && req.origin ? req.origin : ''
  if (origin) return origin.replace(/\/$/, '')

  return 'http://localhost:8000'
}

function getRequestURL(req: PayloadRequest): URL {
  if (typeof req.href === 'string' && req.href) {
    return new URL(req.href)
  }

  const origin = getServerURL(req)
  const pathname = typeof req.pathname === 'string' ? req.pathname : ''
  const search = typeof req.search === 'string' ? req.search : ''
  return new URL(`${origin}${pathname}${search}`)
}

function base64UrlEncode(buffer: Buffer): string {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function createCodeVerifier(): string {
  return base64UrlEncode(randomBytes(32))
}

function createCodeChallenge(verifier: string): string {
  return base64UrlEncode(createHash('sha256').update(verifier).digest())
}

function parseCookies(header: string | null): Record<string, string> {
  const result: Record<string, string> = {}
  if (!header) return result
  for (const part of header.split(';')) {
    const [rawName, ...rawValueParts] = part.split('=')
    if (!rawName || rawValueParts.length === 0) continue
    const name = rawName.trim()
    const value = rawValueParts.join('=').trim()
    if (!name) continue
    result[name] = decodeURIComponent(value)
  }
  return result
}

function buildCookie(
  name: string,
  value: string,
  options?: { maxAge?: number; httpOnly?: boolean },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'SameSite=Lax',
  ]
  if (options?.httpOnly ?? true) parts.push('HttpOnly')
  if (process.env.NODE_ENV === 'production') parts.push('Secure')
  if (typeof options?.maxAge === 'number')
    parts.push(`Max-Age=${options.maxAge}`)
  return parts.join('; ')
}

function clearCookie(name: string): string {
  return `${name}=; Path=/; Max-Age=0; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}; HttpOnly`
}

function redirectWithCookieCleanup(location: string): Response {
  const headers = new Headers()
  headers.append('Set-Cookie', clearCookie(GOOGLE_STATE_COOKIE))
  headers.append('Set-Cookie', clearCookie(GOOGLE_VERIFIER_COOKIE))
  headers.append('Set-Cookie', clearCookie(GOOGLE_RETURN_TO_COOKIE))
  headers.set('Location', location)
  return new Response(null, {
    status: 302,
    headers,
  })
}

function normalizeReturnTo(value: string | null): string {
  if (!value) return '/'
  if (!value.startsWith('/')) return '/'
  if (value.startsWith('//')) return '/'
  return value
}

function getSessionCookie(
  req: PayloadRequest,
  user: Record<string, unknown>,
  email: string,
  sessionId: string,
): Promise<string> {
  const collectionConfig = req.payload.collections.users.config
  const now = new Date()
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

  return (async () => {
    const userId = Number(user.id)

    await req.payload.update({
      collection: 'users',
      id: userId,
      data: {
        sessions: nextSessions,
      } as any,
      depth: 0,
      overrideAccess: true,
      req,
    })

    const tokenFields = getFieldsToSign({
      collectionConfig,
      email,
      sid: sessionId,
      user: {
        ...user,
        collection: 'users',
        _sid: sessionId,
      } as never,
    })

    const { token: sessionToken } = await jwtSign({
      fieldsToSign: tokenFields,
      secret: req.payload.secret,
      tokenExpiration: collectionConfig.auth.tokenExpiration,
    })

    return generatePayloadCookie({
      collectionAuthConfig: collectionConfig.auth,
      cookiePrefix: req.payload.config.cookiePrefix,
      token: sessionToken,
    })
  })()
}

function buildGoogleAuthURL(args: {
  clientId: string
  redirectUri: string
  state: string
  codeChallenge: string
  returnTo: string
}): URL {
  const url = new URL(GOOGLE_AUTH_URL)
  url.searchParams.set('client_id', args.clientId)
  url.searchParams.set('redirect_uri', args.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', 'openid email profile')
  url.searchParams.set('state', args.state)
  url.searchParams.set('code_challenge', args.codeChallenge)
  url.searchParams.set('code_challenge_method', 'S256')
  url.searchParams.set('prompt', 'select_account')
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('include_granted_scopes', 'true')
  url.searchParams.set('returnTo', args.returnTo)
  return url
}

async function fetchGoogleUserInfo(
  accessToken: string,
): Promise<GoogleOAuthUser> {
  const res = await fetch(GOOGLE_USERINFO_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: 'no-store',
  })
  if (!res.ok) {
    throw new Error(`Failed to fetch Google user info (${res.status})`)
  }
  return (await res.json()) as GoogleOAuthUser
}

async function findFirstUserByWhere(req: PayloadRequest, where: any) {
  const result = await req.payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    where,
  })
  return result.docs[0] as
    | {
        id: number
        email?: string | null
        username?: string | null
        auth_provider?: string | null
        google_sub?: string | null
        google_email?: string | null
        sessions?: Array<{ id?: string; expiresAt: string; createdAt: string }>
      }
    | undefined
}

async function ensureProfileExists(
  req: PayloadRequest,
  userId: number,
): Promise<void> {
  const profileResult = await req.payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    req,
    where: {
      user: {
        equals: userId,
      },
    },
  })

  if (profileResult.docs[0]) return

  await req.payload.create({
    collection: 'profiles',
    data: {
      user: userId,
      nickname: randomBytes(6).toString('hex'),
    },
    draft: false,
    overrideAccess: true,
    req,
  })
}

async function linkGoogleAccount(
  req: PayloadRequest,
  user: any,
  google: GoogleOAuthUser,
) {
  const googleSub = readText(google.sub)
  const googleEmail = readText(google.email).toLowerCase()
  if (!googleSub || !googleEmail) {
    throw new Error('Google account information is incomplete.')
  }

  await req.payload.update({
    collection: 'users',
    id: user.id,
    data: {
      auth_provider: 'google',
      google_sub: googleSub,
      google_email: googleEmail,
      email_verified: true,
    },
    depth: 0,
    overrideAccess: true,
    req,
  })

  await ensureProfileExists(req, user.id)

  return {
    ...user,
    auth_provider: 'google',
    google_sub: googleSub,
    google_email: googleEmail,
    email_verified: true,
  }
}

async function createGoogleAccount(
  req: PayloadRequest,
  google: GoogleOAuthUser,
) {
  const googleSub = readText(google.sub)
  const googleEmail = readText(google.email).toLowerCase()
  if (!googleSub || !googleEmail) {
    throw new Error('Google account information is incomplete.')
  }

  const username = `google_${googleSub.replace(/-/g, '').slice(0, 12)}`
  const password = randomUUID()

  const createdUser = await req.payload.create({
    collection: 'users',
    data: {
      username,
      email: googleEmail,
      password,
      auth_provider: 'google',
      google_sub: googleSub,
      google_email: googleEmail,
      email_verified: true,
      account_type: 'consumer',
      account_status: 'active',
      membership_level: 'member',
    },
    draft: false,
    overrideAccess: true,
    req,
  })

  await ensureProfileExists(req, createdUser.id)

  return createdUser as {
    id: number
    email?: string | null
    username?: string | null
    sessions?: Array<{ id?: string; expiresAt: string; createdAt: string }>
  }
}

export const publicLoginEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/login',
  method: 'post',
  handler: async (req) => {
    const body = (await (req as any)
      .json()
      .catch(() => null)) as LoginBody | null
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

    const user = await findFirstUserByWhere(req, {
      or: [lookup],
    })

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

    const upstream = await fetch(new URL('/api/users/login', req.url), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(
        typeof body?.username === 'string' && body.username.trim()
          ? {
              username: body.username.trim(),
              password,
            }
          : {
              email: identifier.toLowerCase(),
              password,
            },
      ),
      cache: 'no-store',
    })

    return upstream
  },
}

export const publicGoogleStartEndpoint: Omit<Endpoint, 'root'> = {
  path: '/google/start',
  method: 'get',
  handler: async (req) => {
    const requestURL = getRequestURL(req)
    const returnTo = normalizeReturnTo(requestURL.searchParams.get('returnTo'))
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI?.trim() ||
      `${getServerURL(req)}/api/users/google/callback`

    if (!clientId) {
      return jsonError(
        ERROR_CODES.VALIDATION_FAILED,
        500,
        'Google 로그인 설정이 아직 준비되지 않았습니다',
      )
    }

    const state = randomUUID()
    const verifier = createCodeVerifier()
    const challenge = createCodeChallenge(verifier)
    const authUrl = buildGoogleAuthURL({
      clientId,
      redirectUri,
      state,
      codeChallenge: challenge,
      returnTo,
    })

    const headers = new Headers()
    headers.append(
      'Set-Cookie',
      buildCookie(GOOGLE_STATE_COOKIE, state, { maxAge: 60 * 10 }),
    )
    headers.append(
      'Set-Cookie',
      buildCookie(GOOGLE_VERIFIER_COOKIE, verifier, { maxAge: 60 * 10 }),
    )
    headers.append(
      'Set-Cookie',
      buildCookie(GOOGLE_RETURN_TO_COOKIE, returnTo, { maxAge: 60 * 10 }),
    )
    headers.set('Location', authUrl.toString())

    return new Response(null, {
      status: 302,
      headers,
    })
  },
}

export const publicGoogleCallbackEndpoint: Omit<Endpoint, 'root'> = {
  path: '/google/callback',
  method: 'get',
  handler: async (req) => {
    const requestURL = getRequestURL(req)
    const cookieHeader = req.headers.get('cookie')
    const cookies = parseCookies(cookieHeader)
    const expectedState = cookies[GOOGLE_STATE_COOKIE]
    const verifier = cookies[GOOGLE_VERIFIER_COOKIE]
    const returnTo = normalizeReturnTo(cookies[GOOGLE_RETURN_TO_COOKIE] || '/')
    const code = requestURL.searchParams.get('code')?.trim() || ''
    const state = requestURL.searchParams.get('state')?.trim() || ''
    const error = requestURL.searchParams.get('error')?.trim() || ''

    if (error) {
      return redirectWithCookieCleanup(
        `${getAppURL()}/login?google=${encodeURIComponent(error)}`,
      )
    }

    if (
      !code ||
      !state ||
      !expectedState ||
      state !== expectedState ||
      !verifier
    ) {
      return redirectWithCookieCleanup(`${getAppURL()}/login?google=state`)
    }

    const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI?.trim() ||
      `${getServerURL(req)}/api/users/google/callback`

    if (!clientId || !clientSecret) {
      return redirectWithCookieCleanup(`${getAppURL()}/login?google=config`)
    }

    try {
      const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
          code_verifier: verifier,
        }),
        cache: 'no-store',
      })

      if (!tokenRes.ok) {
        return redirectWithCookieCleanup(`${getAppURL()}/login?google=token`)
      }

      const tokenBody = (await tokenRes.json()) as {
        access_token?: string
      }
      const accessToken = readText(tokenBody.access_token)

      if (!accessToken) {
        return redirectWithCookieCleanup(`${getAppURL()}/login?google=token`)
      }

      const googleUser = await fetchGoogleUserInfo(accessToken)
      if (!googleUser.email_verified) {
        return redirectWithCookieCleanup(`${getAppURL()}/login?google=verified`)
      }

      const googleSub = readText(googleUser.sub)
      const googleEmail = readText(googleUser.email).toLowerCase()
      if (!googleSub || !googleEmail) {
        return redirectWithCookieCleanup(`${getAppURL()}/login?google=profile`)
      }

      const userBySub = await findFirstUserByWhere(req, {
        google_sub: {
          equals: googleSub,
        },
      })

      const userByEmail = await findFirstUserByWhere(req, {
        email: {
          equals: googleEmail,
        },
      })

      const mergedUser = userBySub
        ? await linkGoogleAccount(req, userBySub, googleUser)
        : userByEmail
          ? await linkGoogleAccount(req, userByEmail, googleUser)
          : await createGoogleAccount(req, googleUser)

      const sessionId = randomUUID()
      const cookie = await getSessionCookie(
        req,
        mergedUser as any,
        googleEmail,
        sessionId,
      )

      const headers = new Headers()
      headers.append('Set-Cookie', clearCookie(GOOGLE_STATE_COOKIE))
      headers.append('Set-Cookie', clearCookie(GOOGLE_VERIFIER_COOKIE))
      headers.append('Set-Cookie', clearCookie(GOOGLE_RETURN_TO_COOKIE))
      headers.append('Set-Cookie', cookie)
      headers.set('Location', `${getAppURL()}${returnTo}`)

      return new Response(null, {
        status: 302,
        headers,
      })
    } catch (err) {
      return redirectWithCookieCleanup(`${getAppURL()}/login?google=failed`)
    }
  },
}

import { cookies } from 'next/headers'

import { TOKEN_COOKIE_NAME } from '@/const'

function parseStoreId(idRaw: string | undefined): number | null {
  if (!idRaw) return null
  const id = Number(idRaw)
  return Number.isFinite(id) ? id : null
}

function getServerURL(): string {
  const configured =
    process.env.NEXT_PUBLIC_SERVER_URL?.trim() || 'http://localhost:8000'
  return configured.replace(/\/$/, '')
}

function findAuthTokenCookie(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): { name: string; value: string } | null {
  const exact = cookieStore.get(TOKEN_COOKIE_NAME)?.value
  return exact ? { name: TOKEN_COOKIE_NAME, value: exact } : null
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const params = await context.params
  const storeId = parseStoreId(params?.id)
  if (storeId == null) {
    return Response.json(
      { message: '유효한 매장 ID가 아닙니다.' },
      { status: 400 },
    )
  }

  const body = await request.json().catch(() => null)
  const cookieStore = await cookies()
  const authCookie = findAuthTokenCookie(cookieStore)
  const headers = new Headers()
  headers.set('Content-Type', 'application/json')

  const incomingCookie = request.headers.get('cookie')?.trim() || ''
  if (incomingCookie) {
    headers.set('Cookie', incomingCookie)
  } else if (authCookie?.value) {
    headers.set('Cookie', `${authCookie.name}=${authCookie.value}`)
  }

  const incomingAuthorization = request.headers.get('authorization')?.trim() || ''
  if (incomingAuthorization) {
    headers.set('Authorization', incomingAuthorization)
  } else if (authCookie?.value) {
    headers.set('Authorization', `JWT ${authCookie.value}`)
  }

  const upstream = await fetch(
    `${getServerURL()}/api/stores/public/${encodeURIComponent(String(storeId))}/view-events`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify(body ?? {}),
      cache: 'no-store',
    },
  )

  const responseHeaders = new Headers()
  const contentType = upstream.headers.get('content-type')
  if (contentType) {
    responseHeaders.set('Content-Type', contentType)
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  })
}

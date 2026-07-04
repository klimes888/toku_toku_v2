'use server'

import { cookies } from 'next/headers'

import { TOKEN_COOKIE_NAME } from '../const'

function findAuthTokenCookie(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
): { name: string; value: string } | null {
  const exact = cookieStore.get(TOKEN_COOKIE_NAME)?.value
  return exact ? { name: TOKEN_COOKIE_NAME, value: exact } : null
}

export const fetchWithToken = async (url: string, options?: RequestInit) => {
  const cookieStore = await cookies()
  const authCookie = findAuthTokenCookie(cookieStore)
  const tenantSlug = process.env.NEXT_PUBLIC_TENANT_SLUG

  const headers = new Headers(options?.headers)
  const isFormDataBody =
    typeof FormData !== 'undefined' && options?.body instanceof FormData

  if (!headers.has('Content-Type') && !isFormDataBody) {
    headers.set('Content-Type', 'application/json')
  }

  // Allow guest/public reads for tenant-scoped collections by providing a tenant hint.
  // Server side resolves this via `x-tenant-slug` (see apps/server/src/access/tenant-access.ts).
  if (tenantSlug && !headers.has('x-tenant-slug')) {
    headers.set('x-tenant-slug', tenantSlug)
  }

  if (authCookie?.value) {
    headers.set('Authorization', `JWT ${authCookie.value}`)
    headers.set('Cookie', `${authCookie.name}=${authCookie.value}`)
  }

  return fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  })
}

export const fetchCMSApi = async (url: string, options?: RequestInit) => {
  const base = process.env.NEXT_PUBLIC_SERVER_URL
  if (!base) {
    throw new Error('NEXT_PUBLIC_SERVER_URL is not set')
  }

  const apiPath = url.startsWith('/') ? url.slice(1) : url
  return fetchWithToken(`${base}/api/${apiPath}`, options)
}

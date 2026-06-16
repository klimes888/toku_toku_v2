'use server'

import { cookies } from 'next/headers'

import { TOKEN_COOKIE_NAME } from '../const'

export const fetchWithToken = async (url: string, options?: RequestInit) => {
  const cookieStore = await cookies()
  const token = cookieStore.get(TOKEN_COOKIE_NAME)?.value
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

  if (token) {
    headers.set('Authorization', `JWT ${token}`)
    headers.set('Cookie', `${TOKEN_COOKIE_NAME}=${token}`)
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

import { getErrorMeta, type ErrorCode } from '@repo/shared/errors'

export type ErrorTranslator = (key: string) => string

export function getErrorMessageKey(code?: ErrorCode): string | null {
  if (!code) return null
  return getErrorMeta(code).messageKey
}

export function getLocalizedErrorMessage(
  t: ErrorTranslator,
  code?: ErrorCode,
  fallback?: string,
): string | null {
  const key = getErrorMessageKey(code)
  if (!key) return fallback ?? null

  try {
    return t(key)
  } catch {
    return fallback ?? null
  }
}

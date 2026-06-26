import type { ERROR_CODES } from './error-codes'

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES]

export type ErrorSeverity = 'info' | 'warning' | 'error' | 'fatal'

export type ErrorCategory = 'auth' | 'validation' | 'permission' | 'resource' | 'system'

export type ErrorMeta = {
  code: ErrorCode
  category: ErrorCategory
  severity: ErrorSeverity
  httpStatus: number
  messageKey: string
  description?: string
}

export type ErrorPayload = {
  code: ErrorCode
  message: string
  meta: ErrorMeta
}

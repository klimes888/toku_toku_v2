import { ERROR_CODES } from './error-codes'
import type { ErrorMeta, ErrorCode } from './types'

export const ERROR_META: Record<ErrorCode, ErrorMeta> = {
  [ERROR_CODES.UNKNOWN]: {
    code: ERROR_CODES.UNKNOWN,
    category: 'system',
    severity: 'fatal',
    httpStatus: 500,
    messageKey: 'errors.unknown',
    description: 'Unknown fallback error.',
  },
  [ERROR_CODES.VALIDATION_FAILED]: {
    code: ERROR_CODES.VALIDATION_FAILED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 400,
    messageKey: 'errors.validationFailed',
    description: 'Input validation failed.',
  },
  [ERROR_CODES.UNAUTHORIZED]: {
    code: ERROR_CODES.UNAUTHORIZED,
    category: 'auth',
    severity: 'warning',
    httpStatus: 401,
    messageKey: 'errors.unauthorized',
    description: 'Authentication is required.',
  },
  [ERROR_CODES.FORBIDDEN]: {
    code: ERROR_CODES.FORBIDDEN,
    category: 'permission',
    severity: 'warning',
    httpStatus: 403,
    messageKey: 'errors.forbidden',
    description: 'The current user is not allowed to access this resource.',
  },
  [ERROR_CODES.NOT_FOUND]: {
    code: ERROR_CODES.NOT_FOUND,
    category: 'resource',
    severity: 'info',
    httpStatus: 404,
    messageKey: 'errors.notFound',
    description: 'Requested resource was not found.',
  },
  [ERROR_CODES.CONFLICT]: {
    code: ERROR_CODES.CONFLICT,
    category: 'resource',
    severity: 'warning',
    httpStatus: 409,
    messageKey: 'errors.conflict',
    description: 'Resource already exists or conflicts with current state.',
  },
  [ERROR_CODES.RATE_LIMITED]: {
    code: ERROR_CODES.RATE_LIMITED,
    category: 'system',
    severity: 'warning',
    httpStatus: 429,
    messageKey: 'errors.rateLimited',
    description: 'Too many requests were made.',
  },
  [ERROR_CODES.INTERNAL_SERVER_ERROR]: {
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    category: 'system',
    severity: 'fatal',
    httpStatus: 500,
    messageKey: 'errors.internalServerError',
    description: 'Unexpected server failure.',
  },
} as const

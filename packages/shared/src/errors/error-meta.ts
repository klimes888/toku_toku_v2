import { ERROR_CODES } from './error-codes'
import type { ErrorCode, ErrorMeta, ErrorPayload } from './types'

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
  [ERROR_CODES.AUTH_LOGIN_FAILED]: {
    code: ERROR_CODES.AUTH_LOGIN_FAILED,
    category: 'auth',
    severity: 'warning',
    httpStatus: 401,
    messageKey: 'errors.authLoginFailed',
    description: 'Login credentials were rejected.',
  },
  [ERROR_CODES.AUTH_LOGOUT_FAILED]: {
    code: ERROR_CODES.AUTH_LOGOUT_FAILED,
    category: 'auth',
    severity: 'warning',
    httpStatus: 400,
    messageKey: 'errors.authLogoutFailed',
    description: 'Logout failed.',
  },
  [ERROR_CODES.AUTH_ME_FAILED]: {
    code: ERROR_CODES.AUTH_ME_FAILED,
    category: 'auth',
    severity: 'info',
    httpStatus: 401,
    messageKey: 'errors.authMeFailed',
    description: 'Authenticated user could not be resolved.',
  },
  [ERROR_CODES.AUTH_GOOGLE_ACCOUNT_EXISTS]: {
    code: ERROR_CODES.AUTH_GOOGLE_ACCOUNT_EXISTS,
    category: 'auth',
    severity: 'warning',
    httpStatus: 409,
    messageKey: 'errors.authGoogleAccountExists',
    description: 'Google-linked account already exists.',
  },
  [ERROR_CODES.SIGNUP_EMAIL_CONFLICT]: {
    code: ERROR_CODES.SIGNUP_EMAIL_CONFLICT,
    category: 'validation',
    severity: 'warning',
    httpStatus: 409,
    messageKey: 'errors.signupEmailConflict',
    description: 'Signup email already exists.',
  },
  [ERROR_CODES.SIGNUP_USERNAME_CONFLICT]: {
    code: ERROR_CODES.SIGNUP_USERNAME_CONFLICT,
    category: 'validation',
    severity: 'warning',
    httpStatus: 409,
    messageKey: 'errors.signupUsernameConflict',
    description: 'Signup username already exists.',
  },
  [ERROR_CODES.SIGNUP_TERMS_REQUIRED]: {
    code: ERROR_CODES.SIGNUP_TERMS_REQUIRED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 400,
    messageKey: 'errors.signupTermsRequired',
    description: 'Agreement is required for signup.',
  },
  [ERROR_CODES.SIGNUP_TOKEN_REQUIRED]: {
    code: ERROR_CODES.SIGNUP_TOKEN_REQUIRED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 400,
    messageKey: 'errors.signupTokenRequired',
    description: 'Verification token is required.',
  },
  [ERROR_CODES.SIGNUP_TOKEN_INVALID]: {
    code: ERROR_CODES.SIGNUP_TOKEN_INVALID,
    category: 'validation',
    severity: 'warning',
    httpStatus: 404,
    messageKey: 'errors.signupTokenInvalid',
    description: 'Verification token is invalid.',
  },
  [ERROR_CODES.SIGNUP_TOKEN_EXPIRED]: {
    code: ERROR_CODES.SIGNUP_TOKEN_EXPIRED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 410,
    messageKey: 'errors.signupTokenExpired',
    description: 'Verification token has expired.',
  },
  [ERROR_CODES.SIGNUP_TOKEN_USED]: {
    code: ERROR_CODES.SIGNUP_TOKEN_USED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 409,
    messageKey: 'errors.signupTokenUsed',
    description: 'Verification token was already used.',
  },
  [ERROR_CODES.SIGNUP_USER_NOT_FOUND]: {
    code: ERROR_CODES.SIGNUP_USER_NOT_FOUND,
    category: 'resource',
    severity: 'info',
    httpStatus: 404,
    messageKey: 'errors.signupUserNotFound',
    description: 'User for signup verification was not found.',
  },
  [ERROR_CODES.SIGNUP_EMAIL_SEND_FAILED]: {
    code: ERROR_CODES.SIGNUP_EMAIL_SEND_FAILED,
    category: 'system',
    severity: 'error',
    httpStatus: 500,
    messageKey: 'errors.signupEmailSendFailed',
    description: 'Signup email could not be sent.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_EMAIL_SEND_FAILED]: {
    code: ERROR_CODES.FORGOT_PASSWORD_EMAIL_SEND_FAILED,
    category: 'system',
    severity: 'error',
    httpStatus: 500,
    messageKey: 'errors.forgotPasswordEmailSendFailed',
    description: 'Password reset email could not be sent.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_TOKEN_REQUIRED]: {
    code: ERROR_CODES.FORGOT_PASSWORD_TOKEN_REQUIRED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 400,
    messageKey: 'errors.forgotPasswordTokenRequired',
    description: 'Password reset token is required.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_TOKEN_INVALID]: {
    code: ERROR_CODES.FORGOT_PASSWORD_TOKEN_INVALID,
    category: 'validation',
    severity: 'warning',
    httpStatus: 404,
    messageKey: 'errors.forgotPasswordTokenInvalid',
    description: 'Password reset token is invalid.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_TOKEN_EXPIRED]: {
    code: ERROR_CODES.FORGOT_PASSWORD_TOKEN_EXPIRED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 410,
    messageKey: 'errors.forgotPasswordTokenExpired',
    description: 'Password reset token has expired.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_TOKEN_USED]: {
    code: ERROR_CODES.FORGOT_PASSWORD_TOKEN_USED,
    category: 'validation',
    severity: 'warning',
    httpStatus: 409,
    messageKey: 'errors.forgotPasswordTokenUsed',
    description: 'Password reset token was already used.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_USER_NOT_FOUND]: {
    code: ERROR_CODES.FORGOT_PASSWORD_USER_NOT_FOUND,
    category: 'resource',
    severity: 'info',
    httpStatus: 404,
    messageKey: 'errors.forgotPasswordUserNotFound',
    description: 'Password reset user was not found.',
  },
  [ERROR_CODES.FORGOT_PASSWORD_RESET_FAILED]: {
    code: ERROR_CODES.FORGOT_PASSWORD_RESET_FAILED,
    category: 'system',
    severity: 'error',
    httpStatus: 500,
    messageKey: 'errors.forgotPasswordResetFailed',
    description: 'Password reset failed.',
  },
  [ERROR_CODES.REVIEW_UNAUTHORIZED]: {
    code: ERROR_CODES.REVIEW_UNAUTHORIZED,
    category: 'auth',
    severity: 'warning',
    httpStatus: 401,
    messageKey: 'errors.reviewUnauthorized',
    description: 'Review action requires login.',
  },
  [ERROR_CODES.REVIEW_PROFILE_NOT_FOUND]: {
    code: ERROR_CODES.REVIEW_PROFILE_NOT_FOUND,
    category: 'resource',
    severity: 'info',
    httpStatus: 404,
    messageKey: 'errors.reviewProfileNotFound',
    description: 'Review profile was not found.',
  },
  [ERROR_CODES.REVIEW_NOT_FOUND]: {
    code: ERROR_CODES.REVIEW_NOT_FOUND,
    category: 'resource',
    severity: 'info',
    httpStatus: 404,
    messageKey: 'errors.reviewNotFound',
    description: 'Review was not found.',
  },
  [ERROR_CODES.REVIEW_IMAGE_INVALID]: {
    code: ERROR_CODES.REVIEW_IMAGE_INVALID,
    category: 'validation',
    severity: 'warning',
    httpStatus: 400,
    messageKey: 'errors.reviewImageInvalid',
    description: 'Review image payload is invalid.',
  },
  [ERROR_CODES.REVIEW_IMAGE_UPLOAD_FAILED]: {
    code: ERROR_CODES.REVIEW_IMAGE_UPLOAD_FAILED,
    category: 'system',
    severity: 'error',
    httpStatus: 500,
    messageKey: 'errors.reviewImageUploadFailed',
    description: 'Review image upload failed.',
  },
  [ERROR_CODES.REVIEW_ACTION_FAILED]: {
    code: ERROR_CODES.REVIEW_ACTION_FAILED,
    category: 'system',
    severity: 'error',
    httpStatus: 500,
    messageKey: 'errors.reviewActionFailed',
    description: 'Review action failed.',
  },
} as const

export function getErrorMeta(code: ErrorCode): ErrorMeta {
  return ERROR_META[code] ?? ERROR_META[ERROR_CODES.UNKNOWN]
}

export function isErrorCode(value: string): value is ErrorCode {
  return value in ERROR_META
}

export function resolveErrorCode(args: {
  code?: string | null
  message?: string | null
  status?: number | null
}): ErrorCode {
  if (args.code && isErrorCode(args.code)) {
    return args.code
  }

  if (args.status === 401) return ERROR_CODES.UNAUTHORIZED
  if (args.status === 403) return ERROR_CODES.FORBIDDEN
  if (args.status === 404) return ERROR_CODES.NOT_FOUND
  if (args.status === 409) return ERROR_CODES.CONFLICT
  if (args.status === 410) return ERROR_CODES.SIGNUP_TOKEN_EXPIRED
  if (args.status === 429) return ERROR_CODES.RATE_LIMITED

  const message = args.message?.toLowerCase() ?? ''
  if (message.includes('로그인')) return ERROR_CODES.UNAUTHORIZED
  if (message.includes('이메일') && message.includes('이미')) {
    return ERROR_CODES.SIGNUP_EMAIL_CONFLICT
  }
  if (message.includes('username') || message.includes('계정')) {
    return ERROR_CODES.SIGNUP_USERNAME_CONFLICT
  }
  if (message.includes('토큰') && message.includes('만료')) {
    return ERROR_CODES.SIGNUP_TOKEN_EXPIRED
  }
  if (message.includes('토큰') && message.includes('사용')) {
    return ERROR_CODES.SIGNUP_TOKEN_USED
  }

  return ERROR_CODES.UNKNOWN
}

export function createErrorPayload(
  code: ErrorCode,
  message?: string | null,
): ErrorPayload {
  const meta = getErrorMeta(code)
  return {
    code,
    message: message?.trim() || meta.description || meta.messageKey,
    meta,
  }
}

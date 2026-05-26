type TraceRequestLike = {
  method?: unknown
  url?: unknown
  originalUrl?: unknown
  route?: unknown
  user?: unknown
  payload?: unknown
  __accessTraceId?: string
} | null

type TraceDetails = Record<string, unknown>

const ACCESS_TRACE_ENV_KEYS = [
  'PAYLOAD_ACCESS_TRACE',
  'ACCESS_TRACE',
  'DEBUG_ACCESS_TRACE',
] as const

const FOCUSED_TRACE_STAGE_PREFIXES = [
  'policy-helpers.access_grants',
  'policy-helpers.roles',
  'policy-helpers.stores',
  'lightweight-access.',
  'roles.createAccess',
  'roles.validateRole',
  'access-grants.validateAccessGrant',
  'tenant-access.',
] as const

function isEnabled(): boolean {
  const debugMode = process.env.DEBUG_MODE === '1'
  return (
    debugMode || ACCESS_TRACE_ENV_KEYS.some((key) => process.env[key] === '1')
  )
}

function isVerbose(): boolean {
  const debugMode = process.env.DEBUG_MODE === '1'
  return debugMode || process.env.ACCESS_TRACE_VERBOSE === '1'
}

function shouldLogStage(stage: string): boolean {
  if (isVerbose()) {
    return true
  }

  if (stage.endsWith(':cache-hit') || stage.endsWith(':promise-hit')) {
    return false
  }

  return FOCUSED_TRACE_STAGE_PREFIXES.some((prefix) => stage.startsWith(prefix))
}

function getReqUser(req: TraceRequestLike): Record<string, unknown> | null {
  return req && typeof req.user === 'object' && req.user !== null
    ? (req.user as Record<string, unknown>)
    : null
}

function nextTraceId(): string {
  return `access-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function getAccessTraceId(req: TraceRequestLike): string {
  if (!req) {
    return 'access-no-req'
  }

  if (
    typeof req.__accessTraceId === 'string' &&
    req.__accessTraceId.length > 0
  ) {
    return req.__accessTraceId
  }

  const traceId = nextTraceId()
  req.__accessTraceId = traceId
  return traceId
}

function getRequestMeta(req: TraceRequestLike): TraceDetails {
  const user = getReqUser(req)

  return {
    traceId: getAccessTraceId(req),
    method: typeof req?.method === 'string' ? req.method : undefined,
    url:
      typeof req?.originalUrl === 'string'
        ? req.originalUrl
        : typeof req?.url === 'string'
          ? req.url
          : undefined,
    userId:
      typeof user?.id === 'string' || typeof user?.id === 'number'
        ? user.id
        : undefined,
    accountType:
      typeof user?.account_type === 'string' ? user.account_type : undefined,
  }
}

export function logAccessTrace(
  req: TraceRequestLike,
  stage: string,
  details: TraceDetails = {},
): void {
  if (!isEnabled() || !shouldLogStage(stage)) {
    return
  }

  console.info('[access-trace]', {
    stage,
    ...getRequestMeta(req),
    ...details,
  })
}

export async function traceAccessStep<T>(args: {
  req: TraceRequestLike
  stage: string
  details?: TraceDetails
  run: () => Promise<T> | T
}): Promise<T> {
  if (!isEnabled()) {
    return args.run()
  }

  const startedAt = Date.now()
  logAccessTrace(args.req, `${args.stage}:start`, args.details)

  try {
    const result = await args.run()
    logAccessTrace(args.req, `${args.stage}:end`, {
      ...args.details,
      durationMs: Date.now() - startedAt,
    })
    return result
  } catch (error) {
    logAccessTrace(args.req, `${args.stage}:error`, {
      ...args.details,
      durationMs: Date.now() - startedAt,
      error:
        error instanceof Error
          ? {
              name: error.name,
              message: error.message,
            }
          : String(error),
    })
    throw error
  }
}

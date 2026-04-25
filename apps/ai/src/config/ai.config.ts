import ENV from './env'

function normalizeStart(value: number | undefined) {
  if (!Number.isInteger(value) || value == null || value < 0) {
    return 0
  }

  return value
}

function normalizeEnd(value: number | undefined) {
  if (!Number.isInteger(value) || value == null || value < 0) {
    return 0
  }

  return value
}

export const AI_CONFIG = {
  categorization: {
    range: {
      end: normalizeEnd(ENV.CATEGORIZE_END),
      start: normalizeStart(ENV.CATEGORIZE_START),
    },
  },
} as const

export function resolveRange(args: { end?: number; start?: number }) {
  const start = args.start ?? AI_CONFIG.categorization.range.start
  const rawEnd = args.end ?? AI_CONFIG.categorization.range.end

  return {
    end: rawEnd === 0 ? undefined : rawEnd,
    start,
  }
}

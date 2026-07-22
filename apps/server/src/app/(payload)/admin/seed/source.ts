import type { PayloadRequest } from 'payload'

export type CrawlingSeedSource = 'bundled' | 'latest'

export function normalizeCrawlingSeedSource(
  value: unknown,
): CrawlingSeedSource {
  if (value === 'bundled') {
    return 'bundled'
  }

  return 'latest'
}

export function resolveCrawlingSeedSource(input?: {
  req?: PayloadRequest
  value?: unknown
}): CrawlingSeedSource {
  if (input?.value != null) {
    return normalizeCrawlingSeedSource(input.value)
  }

  const reqSource =
    typeof input?.req === 'object' && input.req
      ? (input.req as PayloadRequest & {
          context?: {
            crawlingSeedSource?: unknown
          }
        }).context?.crawlingSeedSource
      : undefined

  if (reqSource != null) {
    return normalizeCrawlingSeedSource(reqSource)
  }

  return normalizeCrawlingSeedSource(process.env.CRAWLING_SEED_SOURCE)
}

export function shouldUseBundledInputs(source: CrawlingSeedSource): boolean {
  return source === 'bundled'
}

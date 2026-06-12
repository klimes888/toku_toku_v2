import type { ChatCompletionMessage, LLMClient } from './llm-client'

interface OpenAIEmbeddingResponse {
  data: Array<{
    embedding: number[]
    index: number
  }>
  model: string
}

interface OpenAIChatCompletionResponse {
  choices: Array<{
    index: number
    message: {
      content: string | Array<{ text?: string; type?: string }>
      role: 'assistant' | 'system' | 'user'
    }
  }>
  model: string
}

export interface OpenAIClientOptions {
  apiKey: string
  baseUrl?: string
  maxRequestsPerMinute?: number
  maxRetries?: number
}

type OpenAIErrorPayload = {
  error?: {
    code?: string | null
    message?: string | null
    param?: string | null
    type?: string | null
  }
}

function normalizeBaseUrl(value?: string): string {
  return (value || 'https://api.openai.com/v1').replace(/\/+$/, '')
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function extractRetryDelayMs(args: {
  bodyText: string
  headers: Headers
  attempt: number
}): number {
  const retryAfterHeader = args.headers.get('retry-after-ms') ?? args.headers.get('retry-after')
  if (retryAfterHeader) {
    const numeric = Number(retryAfterHeader)
    if (Number.isFinite(numeric) && numeric > 0) {
      return retryAfterHeader === args.headers.get('retry-after') ? numeric * 1000 : numeric
    }

    const dateValue = Date.parse(retryAfterHeader)
    if (!Number.isNaN(dateValue)) {
      return Math.max(0, dateValue - Date.now())
    }
  }

  const bodyDelayMatch = args.bodyText.match(/try again in\s+(\d+)(ms|s)/i)
  if (bodyDelayMatch) {
    const value = Number(bodyDelayMatch[1])
    const unit = bodyDelayMatch[2]
    if (Number.isFinite(value) && value > 0) {
      return unit?.toLowerCase() === 's' ? value * 1000 : value
    }
  }

  const base = Math.min(2000, 250 * 2 ** args.attempt)
  const jitter = Math.floor(Math.random() * 150)
  return base + jitter
}

function parseOpenAIError(bodyText: string): OpenAIErrorPayload | null {
  try {
    return JSON.parse(bodyText) as OpenAIErrorPayload
  } catch {
    return null
  }
}

function isRetriableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504
}

function isUnsupportedTemperatureError(bodyText: string): boolean {
  const payload = parseOpenAIError(bodyText)
  return payload?.error?.param === 'temperature' && payload?.error?.code === 'unsupported_value'
}

class OpenAIRateLimiter {
  private active = Promise.resolve()
  private readonly timestamps: number[] = []

  constructor(private readonly maxRequestsPerMinute: number) {}

  acquire(): Promise<void> {
    const run = this.active.then(async () => {
      while (true) {
        const now = Date.now()
        while (this.timestamps.length > 0) {
          const oldestActiveTimestamp = this.timestamps[0]
          if (typeof oldestActiveTimestamp !== 'number' || now - oldestActiveTimestamp < 60_000) {
            break
          }

          this.timestamps.shift()
        }

        if (this.timestamps.length < this.maxRequestsPerMinute) {
          this.timestamps.push(now)
          return
        }

        const oldest = this.timestamps[0]
        if (typeof oldest !== 'number') {
          this.timestamps.push(now)
          return
        }
        const waitMs = Math.max(1, 60_000 - (now - oldest))
        await delay(waitMs)
      }
    })

    this.active = run.catch(() => {})
    return run
  }
}

function getMessageContent(
  value: string | Array<{ text?: string; type?: string }> | undefined,
): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }

  if (Array.isArray(value)) {
    const text = value
      .map((item) => item.text?.trim())
      .filter((part): part is string => Boolean(part))
      .join('\n')
      .trim()

    return text.length > 0 ? text : null
  }

  return null
}

function serializeError(error: unknown): {
  cause?: unknown
  message: string
  name: string
  stack?: string | null
} {
  if (error instanceof Error) {
    return {
      cause: (error as Error & { cause?: unknown }).cause,
      message: error.message,
      name: error.name,
      stack: error.stack ?? null,
    }
  }

  return {
    message: String(error),
    name: 'UnknownError',
  }
}

export class OpenAIClient implements LLMClient {
  private static rateLimiterByKey = new Map<string, OpenAIRateLimiter>()

  private readonly apiKey: string
  private readonly baseUrl: string
  private readonly maxRetries: number
  private readonly rateLimiter: OpenAIRateLimiter

  constructor(options: OpenAIClientOptions) {
    this.apiKey = options.apiKey
    this.baseUrl = normalizeBaseUrl(options.baseUrl)
    this.maxRetries = Math.max(0, options.maxRetries ?? 5)

    const maxRequestsPerMinute = Math.max(1, options.maxRequestsPerMinute ?? 450)
    const limiterKey = `${this.baseUrl}:${maxRequestsPerMinute}`
    const existingLimiter = OpenAIClient.rateLimiterByKey.get(limiterKey)
    this.rateLimiter =
      existingLimiter ??
      (() => {
        const limiter = new OpenAIRateLimiter(maxRequestsPerMinute)
        OpenAIClient.rateLimiterByKey.set(limiterKey, limiter)
        return limiter
      })()
  }

  private async fetchWithRetry(url: string, init: RequestInit, operationName: string): Promise<Response> {
    for (let attempt = 0; ; attempt += 1) {
      await this.rateLimiter.acquire()

      let response: Response
      try {
        response = await fetch(url, init)
      } catch (error) {
        const details = serializeError(error)
        const cause =
          details.cause instanceof Error
            ? `${details.cause.name}: ${details.cause.message}`
            : details.cause != null
              ? String(details.cause)
              : null
        throw new Error(
          `OpenAI ${operationName} request failed before receiving a response: ${details.message}` +
            (cause ? ` | cause: ${cause}` : ''),
          { cause: error },
        )
      }

      if (response.ok) {
        return response
      }

      const bodyText = await response.text()
      const payload = parseOpenAIError(bodyText)
      const errorCode = payload?.error?.code ?? null
      const shouldRetry = isRetriableStatus(response.status) || errorCode === 'rate_limit_exceeded'

      if (!shouldRetry || attempt >= this.maxRetries) {
        throw new Error(`OpenAI ${operationName} request failed: ${response.status} ${bodyText}`)
      }

      const waitMs = extractRetryDelayMs({
        attempt,
        bodyText,
        headers: response.headers,
      })

      await delay(waitMs)
    }
  }

  async isReady(): Promise<boolean> {
    const response = await fetch(`${this.baseUrl}/models`, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
      method: 'GET',
    })

    return response.ok
  }

  async createEmbeddings(model: string, input: string[]): Promise<number[][]> {
    const response = await this.fetchWithRetry(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        input,
        model,
      }),
    }, 'embedding')

    const payload = (await response.json()) as OpenAIEmbeddingResponse

    return payload.data
      .sort((left, right) => left.index - right.index)
      .map((item) => item.embedding)
  }

  async createChatCompletion(options: {
    messages: ChatCompletionMessage[]
    model: string
    temperature?: number
  }): Promise<string> {
    const createBody = (includeTemperature: boolean) =>
      JSON.stringify({
        model: options.model,
        messages: options.messages,
        ...(includeTemperature && options.temperature !== undefined
          ? { temperature: options.temperature }
          : {}),
      })

    const sendRequest = (body: string) =>
      this.fetchWithRetry(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body,
      }, 'chat')

    let response: Response

    try {
      response = await sendRequest(createBody(true))
    } catch (error) {
      if (
        options.temperature !== undefined &&
        error instanceof Error &&
        isUnsupportedTemperatureError(error.message)
      ) {
        response = await sendRequest(createBody(false))
      } else {
        throw error
      }
    }

    const payload = (await response.json()) as OpenAIChatCompletionResponse
    const content = getMessageContent(payload.choices[0]?.message?.content)

    if (!content) {
      throw new Error(`OpenAI chat completion returned no content for model ${options.model}`)
    }

    return content
  }
}

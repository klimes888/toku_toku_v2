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
}

function normalizeBaseUrl(value?: string): string {
  return (value || 'https://api.openai.com/v1').replace(/\/+$/, '')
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

export class OpenAIClient implements LLMClient {
  private readonly apiKey: string
  private readonly baseUrl: string

  constructor(options: OpenAIClientOptions) {
    this.apiKey = options.apiKey
    this.baseUrl = normalizeBaseUrl(options.baseUrl)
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
    const response = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        input,
        model,
      }),
    })

    if (!response.ok) {
      const message = await response.text()
      throw new Error(`OpenAI embedding request failed: ${response.status} ${message}`)
    }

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
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages: options.messages,
        temperature: options.temperature ?? 0.1,
      }),
    })

    if (!response.ok) {
      const message = await response.text()
      throw new Error(`OpenAI chat request failed: ${response.status} ${message}`)
    }

    const payload = (await response.json()) as OpenAIChatCompletionResponse
    const content = getMessageContent(payload.choices[0]?.message?.content)

    if (!content) {
      throw new Error(`OpenAI chat completion returned no content for model ${options.model}`)
    }

    return content
  }
}

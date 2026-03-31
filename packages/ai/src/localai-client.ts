export interface LocalAIEmbeddingResponse {
  data: Array<{
    embedding: number[]
    index: number
  }>
  model: string
}

export interface ChatCompletionMessage {
  content: string
  role: 'assistant' | 'system' | 'user'
}

export interface LocalAIChatCompletionResponse {
  choices: Array<{
    index: number
    message: ChatCompletionMessage
  }>
  model: string
}

export interface LocalAIClientOptions {
  apiKey?: string
  baseUrl: string
}

export class LocalAIClient {
  private readonly apiKey?: string
  private readonly baseUrl: string

  constructor(options: LocalAIClientOptions) {
    this.apiKey = options.apiKey
    this.baseUrl = options.baseUrl.replace(/\/+$/, '')
  }

  async isReady(): Promise<boolean> {
    const response = await fetch(`${this.baseUrl}/readyz`)
    return response.ok
  }

  async createEmbeddings(model: string, input: string[]): Promise<number[][]> {
    const response = await fetch(`${this.baseUrl}/v1/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        input,
        model,
      }),
    })

    if (!response.ok) {
      const message = await response.text()
      throw new Error(`LocalAI embedding request failed: ${response.status} ${message}`)
    }

    const payload = (await response.json()) as LocalAIEmbeddingResponse

    return payload.data
      .sort((left, right) => left.index - right.index)
      .map((item) => item.embedding)
  }

  async createChatCompletion(options: {
    messages: ChatCompletionMessage[]
    model: string
    temperature?: number
  }): Promise<string> {
    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: options.model,
        messages: options.messages,
        temperature: options.temperature ?? 0.1,
      }),
    })

    if (!response.ok) {
      const message = await response.text()
      throw new Error(`LocalAI chat request failed: ${response.status} ${message}`)
    }

    const payload = (await response.json()) as LocalAIChatCompletionResponse
    const content = payload.choices[0]?.message.content?.trim()

    if (!content) {
      throw new Error(`LocalAI chat completion returned no content for model ${options.model}`)
    }

    return content
  }
}

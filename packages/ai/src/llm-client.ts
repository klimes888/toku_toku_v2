export interface ChatCompletionMessage {
  content: string
  role: 'assistant' | 'system' | 'user'
}

export interface LLMClient {
  createChatCompletion(options: {
    messages: ChatCompletionMessage[]
    model: string
    temperature?: number
  }): Promise<string>
  createEmbeddings(model: string, input: string[]): Promise<number[][]>
  isReady(): Promise<boolean>
}

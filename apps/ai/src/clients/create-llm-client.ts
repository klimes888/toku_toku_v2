import { LocalAIClient, OpenAIClient } from '@repo/ai'
import type { LLMClient, LLMProvider } from '@repo/ai'

import ENV from '../config/env'

export function createLLMClient(provider: LLMProvider): LLMClient {
  if (provider === 'openai') {
    if (!ENV.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is required when --provider openai is used')
    }

    return new OpenAIClient({
      apiKey: ENV.OPENAI_API_KEY,
      baseUrl: ENV.OPENAI_BASE_URL,
    })
  }

  return new LocalAIClient({
    baseUrl: ENV.LOCALAI_URL,
  })
}

import path from 'node:path'

import dotenv from 'dotenv'

dotenv.config({
  path: path.resolve(process.cwd(), '.env'),
})

const ENV = {
  AI_PROVIDER: (process.env.AI_PROVIDER || 'localai') as 'localai' | 'openai',
  PAYLOAD_API_TOKEN: process.env.PAYLOAD_API_TOKEN || '',
  PAYLOAD_API_URL: process.env.PAYLOAD_API_URL || 'http://localhost:8000/api',
  LOCALAI_URL: process.env.LOCALAI_URL || 'http://localhost:8080',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || '',
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  OPENAI_MODEL: process.env.OPENAI_MODEL || 'gpt-5-mini',
  CATEGORIZE_MODEL: process.env.CATEGORIZE_MODEL || 'gpt-5-mini',
  STORE_EVAL_MODEL: process.env.STORE_EVAL_MODEL || 'gpt-5-mini',
  STORE_AI_MODEL: process.env.STORE_AI_MODEL || 'gpt-5-mini',
  CATEGORIZE_START: Number(process.env.CATEGORIZE_START || 0),
  CATEGORIZE_END: Number(process.env.CATEGORIZE_END || 0),
  STORE_CONTENT_GENERATE_MODEL: process.env.STORE_CONTENT_GENERATE_MODEL || '',
  STORE_CONTENT_TRANSLATE_MODEL:
    process.env.STORE_CONTENT_TRANSLATE_MODEL || '',
  STORE_TRANS_MODEL: process.env.STORE_TRANS_MODEL || 'gpt-4o-mini',
  STORE_CONTENT_START: Number(process.env.STORE_CONTENT_START || 0),
  STORE_CONTENT_END: Number(process.env.STORE_CONTENT_END || 0),
  MENU_CONTENT_REWRITE_MODEL: process.env.MENU_CONTENT_REWRITE_MODEL || '',
  MENU_CONTENT_TRANSLATE_MODEL: process.env.MENU_CONTENT_TRANSLATE_MODEL || '',
  MENU_CONTENT_REQUEST_BATCH_SIZE: Number(
    process.env.MENU_CONTENT_REQUEST_BATCH_SIZE || 22,
  ),
  MENU_CONTENT_REQUEST_SPACING_MS: Number(
    process.env.MENU_CONTENT_REQUEST_SPACING_MS || 1000,
  ),
  CATEGORY_TRANSLATION_REQUEST_BATCH_SIZE: Number(
    process.env.CATEGORY_TRANSLATION_REQUEST_BATCH_SIZE || 20,
  ),
  MENU_CONTENT_START: Number(process.env.MENU_CONTENT_START || 0),
  MENU_CONTENT_END: Number(process.env.MENU_CONTENT_END || 0),
  POPULARITY_START: Number(process.env.POPULARITY_START || 0),
  POPULARITY_END: Number(process.env.POPULARITY_END || 0),
  TRANSLATE_MODEL: process.env.TRANSLATE_MODEL || 'qwen2.5',
  BATCH_SIZE: Number(process.env.BATCH_SIZE || 5),
  TRANSLATE_LANGS: [
    {
      code: 'ko',
      name: 'Korean',
    },
    {
      code: 'en',
      name: 'English',
    },
    {
      code: 'zh',
      name: 'Chinese',
    },
  ],
}

export default ENV

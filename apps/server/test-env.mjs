import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const SERVER_ROOT = dirname

async function loadEnv() {
  const envPath = path.resolve(SERVER_ROOT, '.env.development')
  console.log('Loading from:', envPath)
  
  try {
    const content = await readFile(envPath, 'utf-8')
    console.log('File read successfully')
    const lines = content.split('\n')
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq === -1) continue
      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (key && process.env[key] == null) {
        process.env[key] = value
        console.log(`Set ${key} = ${value}`)
      }
    }
  } catch (error) {
    console.error('Failed to load .env.development:', error)
  }
}

await loadEnv()
console.log('PAYLOAD_SECRET after loadEnv:', process.env.PAYLOAD_SECRET)

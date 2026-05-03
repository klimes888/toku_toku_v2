import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { inspect } from 'node:util'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const LOG_FILE_PATH = path.join(AI_ROOT, 'outputs/log.md')

type LogLevel = 'error' | 'info' | 'log' | 'warn'

type OriginalConsole = {
  error: typeof console.error
  info: typeof console.info
  log: typeof console.log
  warn: typeof console.warn
}

function formatArgs(args: unknown[]) {
  return args
    .map((arg) =>
      typeof arg === 'string'
        ? arg
        : inspect(arg, {
            breakLength: 120,
            colors: false,
            compact: false,
            depth: 8,
          }),
    )
    .join(' ')
}

function formatLine(level: LogLevel, args: unknown[]) {
  const timestamp = new Date().toISOString()
  return `[${timestamp}] [${level.toUpperCase()}] ${formatArgs(args)}`
}

async function appendMarkdown(line: string) {
  await mkdir(path.dirname(LOG_FILE_PATH), { recursive: true })
  await appendFile(LOG_FILE_PATH, `${line}\n`, 'utf-8')
}

export async function startRunLogger(args: {
  options: unknown
  workerName: string
}) {
  const originalConsole: OriginalConsole = {
    error: console.error.bind(console),
    info: console.info.bind(console),
    log: console.log.bind(console),
    warn: console.warn.bind(console),
  }

  let queue = Promise.resolve()

  const writeLine = (level: LogLevel, logArgs: unknown[]) => {
    const line = formatLine(level, logArgs)
    queue = queue.then(() => appendMarkdown(line)).catch(() => undefined)
  }

  const patchMethod = (level: LogLevel) => {
    const original = originalConsole[level]
    console[level] = ((...logArgs: unknown[]) => {
      original(...logArgs)
      writeLine(level, logArgs)
    }) as typeof console.log
  }

  patchMethod('log')
  patchMethod('info')
  patchMethod('warn')
  patchMethod('error')

  await appendMarkdown('')
  await appendMarkdown(`## ${new Date().toISOString()} ${args.workerName}`)
  await appendMarkdown('')
  await appendMarkdown('```text')
  await appendMarkdown(formatLine('info', ['run started', { options: args.options, worker: args.workerName }]))

  const restore = async () => {
    console.log = originalConsole.log
    console.info = originalConsole.info
    console.warn = originalConsole.warn
    console.error = originalConsole.error
    await queue
    await appendMarkdown('```')
  }

  return {
    logFilePath: LOG_FILE_PATH,
    restore,
  }
}

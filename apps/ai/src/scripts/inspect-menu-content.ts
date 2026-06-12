import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const DEFAULT_OUTPUT_ROOT = path.join(AI_ROOT, 'outputs/categorization')

type CliArgs = {
  limit: number | null
  outputRoot: string
  target: string | null
}

type StoreRun = {
  failurePath: string | null
  rawDir: string
  storeDirName: string
  storeRoot: string
  timestampDirName: string
}

type ChunkAnalysis = {
  chunkPath: string
  kindCounts: Record<string, number>
  issues: string[]
  logError?: string | null
  logPhase?: string | null
  parseError?: string | null
  parseLocation?: {
    column: number
    line: number
  } | null
  snippet?: string | null
  schema: 'items' | 'legacy' | 'unknown' | 'error'
  storeDirName: string
  timestampDirName: string
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    limit: null,
    outputRoot: DEFAULT_OUTPUT_ROOT,
    target: null,
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (!arg) continue
    const next = argv[index + 1]

    if (arg === '--') {
      continue
    }

    if (arg === '--target') {
      if (!next) throw new Error('Missing value for --target')
      args.target = next
      index += 1
      continue
    }

    if (arg === '--root') {
      if (!next) throw new Error('Missing value for --root')
      args.outputRoot = path.resolve(next)
      index += 1
      continue
    }

    if (arg === '--limit') {
      if (!next) throw new Error('Missing value for --limit')
      const parsed = Number(next)
      if (!Number.isInteger(parsed) || parsed < 1) {
        throw new Error(`Invalid value for --limit: ${next}`)
      }
      args.limit = parsed
      index += 1
      continue
    }

    if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    }

    if (!arg.startsWith('-') && !args.target) {
      args.target = arg
      continue
    }

    throw new Error(`Unknown option: ${arg}`)
  }

  return args
}

function printHelp() {
  console.log([
    'Usage: pnpm inspect:menu-content --target <string> [--root <path>] [--limit <n>]',
    '',
    'Scans apps/ai/outputs/categorization/**/**/menu-content/raw/*.txt and *.error.json',
    'and reports parse issues, chunk error logs, missing item kinds, duplicate keys, and raw snippets.',
  ].join('\n'))
}

function includesText(haystack: string, needle: string) {
  if (!needle) return true
  return haystack.includes(needle) || haystack.toLowerCase().includes(needle.toLowerCase())
}

async function listStoreRuns(outputRoot: string): Promise<StoreRun[]> {
  const timestamps = await readdir(outputRoot, { withFileTypes: true }).catch(() => [])
  const stores: StoreRun[] = []

  for (const timestampEntry of timestamps) {
    if (!timestampEntry.isDirectory()) continue
    const timestampDirName = timestampEntry.name
    const timestampRoot = path.join(outputRoot, timestampDirName)
    const storeEntries = await readdir(timestampRoot, { withFileTypes: true }).catch(() => [])

    for (const storeEntry of storeEntries) {
      if (!storeEntry.isDirectory()) continue
      const storeDirName = storeEntry.name
      const storeRoot = path.join(timestampRoot, storeDirName)
      const rawDir = path.join(storeRoot, 'menu-content', 'raw')
      const failurePath = path.join(storeRoot, 'menu-content', 'menu-content.failures.json')
      stores.push({
        failurePath,
        rawDir,
        storeDirName,
        storeRoot,
        timestampDirName,
      })
    }
  }

  return stores
}

async function readFailureSummary(failurePath: string) {
  try {
    const text = await readFile(failurePath, 'utf-8')
    const parsed = JSON.parse(text) as {
      failures?: Array<{ parseError?: string | null; reason?: string; rawResponsePath?: string | null }>
      store?: string
    }
    return parsed
  } catch {
    return null
  }
}

function getSnippet(text: string, position: number) {
  const safePos = Math.max(0, Math.min(position, text.length))
  const start = Math.max(0, safePos - 180)
  const end = Math.min(text.length, safePos + 220)
  return text.slice(start, end)
}

function getLineCol(text: string, position: number) {
  const safePos = Math.max(0, Math.min(position, text.length))
  const prefix = text.slice(0, safePos)
  const lines = prefix.split('\n')
  return {
    column: lines[lines.length - 1]?.length ?? 0,
    line: lines.length,
  }
}

function extractJsonParsePosition(message: string) {
  const match = message.match(/position\s+(\d+)/i)
  if (!match) return null
  return Number(match[1])
}

function analyzeParsedValue(value: unknown): {
  issues: string[]
  kindCounts: Record<string, number>
  schema: 'items' | 'legacy' | 'unknown' | 'error'
} {
  const issues: string[] = []
  const kindCounts: Record<string, number> = {}
  const seenKeys = new Map<string, Set<string>>()

  function markKey(kind: string, key: string) {
    if (!key) return
    const keys = seenKeys.get(kind) ?? new Set<string>()
    if (keys.has(key)) {
      issues.push(`duplicate_${kind}_key`)
    } else {
      keys.add(key)
      seenKeys.set(kind, keys)
    }
  }

  if (!value || typeof value !== 'object') {
    issues.push('top_level_not_object')
    return { issues, kindCounts, schema: 'unknown' }
  }

  const record = value as Record<string, unknown>

  if (typeof record.error === 'string' && typeof record.phase === 'string') {
    issues.push('chunk_error_log')
    return { issues, kindCounts, schema: 'error' }
  }

  const items = Array.isArray(record.items) ? record.items : null

  if (!items) {
    const legacyMenuGroups = Array.isArray(record.menu_groups)
      ? record.menu_groups
      : null
    const legacyMenus = Array.isArray(record.menus) ? record.menus : null
    const legacyCategories = Array.isArray(record.menu_categories)
      ? record.menu_categories
      : null

    if (legacyMenuGroups || legacyMenus || legacyCategories) {
      kindCounts.menu_group = legacyMenuGroups?.length ?? 0
      kindCounts.menu = legacyMenus?.length ?? 0
      kindCounts.menu_category = legacyCategories?.length ?? 0

      for (const item of legacyMenuGroups ?? []) {
        if (!item || typeof item !== 'object') continue
        const key = typeof (item as Record<string, unknown>).key === 'string'
          ? String((item as Record<string, unknown>).key)
          : ''
        markKey('menu_group', key)
      }

      for (const item of legacyMenus ?? []) {
        if (!item || typeof item !== 'object') continue
        const key = typeof (item as Record<string, unknown>).key === 'string'
          ? String((item as Record<string, unknown>).key)
          : ''
        markKey('menu', key)
      }

      for (const item of legacyCategories ?? []) {
        if (!item || typeof item !== 'object') continue
        const key = typeof (item as Record<string, unknown>).menu_key === 'string'
          ? String((item as Record<string, unknown>).menu_key)
          : ''
        markKey('menu_category', key)
      }

      return {
        issues,
        kindCounts,
        schema: 'legacy',
      }
    }

    issues.push('missing_items_array')
    return { issues, kindCounts, schema: 'unknown' }
  }

  for (const item of items) {
    if (Array.isArray(item)) {
      const kind = typeof item[0] === 'string' ? String(item[0]) : 'missing_kind'
      kindCounts[kind] = (kindCounts[kind] ?? 0) + 1

      if (kind === 'missing_kind') {
        issues.push('missing_kind')
        continue
      }

      if (kind === 'g') {
        markKey('menu_group', typeof item[1] === 'string' ? item[1] : '')
        continue
      }

      if (kind === 'm') {
        markKey('menu', typeof item[1] === 'string' ? item[1] : '')
        continue
      }

      issues.push(`unknown_tuple_kind:${kind}`)
      continue
    }

    if (!item || typeof item !== 'object') {
      kindCounts.unknown = (kindCounts.unknown ?? 0) + 1
      issues.push('non_object_item')
      continue
    }

    const kind =
      typeof (item as Record<string, unknown>).kind === 'string'
        ? String((item as Record<string, unknown>).kind)
        : 'missing_kind'
    kindCounts[kind] = (kindCounts[kind] ?? 0) + 1

    if (kind === 'missing_kind') {
      issues.push('missing_kind')
    }

    if (kind === 'menu_group' || kind === 'menu') {
      const key =
        typeof (item as Record<string, unknown>).key === 'string'
          ? String((item as Record<string, unknown>).key)
          : ''
      markKey(kind, key)
    }

    if (kind === 'menu_category') {
      const key =
        typeof (item as Record<string, unknown>).menu_key === 'string'
          ? String((item as Record<string, unknown>).menu_key)
          : ''
      markKey(kind, key)
    }
  }

  const compactGroupCount = kindCounts.g ?? 0
  const compactMenuCount = kindCounts.m ?? 0
  if ((kindCounts.menu_group ?? compactGroupCount) === 0) {
    issues.push('no_menu_group_items')
  }
  if ((kindCounts.menu ?? compactMenuCount) === 0) {
    issues.push('no_menu_items')
  }

  return { issues, kindCounts, schema: 'items' }
}

async function analyzeChunk(chunkPath: string, store: StoreRun): Promise<ChunkAnalysis> {
  const text = await readFile(chunkPath, 'utf-8')

  try {
    const parsed = JSON.parse(text) as unknown
    const { issues, kindCounts, schema } = analyzeParsedValue(parsed)
    const record =
      parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>)
        : null
    return {
      chunkPath,
      kindCounts,
      issues: issues.length ? issues : ['ok'],
      logError:
        schema === 'error' && typeof record?.error === 'string'
          ? record.error
          : null,
      logPhase:
        schema === 'error' && typeof record?.phase === 'string'
          ? record.phase
          : null,
      schema,
      storeDirName: store.storeDirName,
      timestampDirName: store.timestampDirName,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const position = extractJsonParsePosition(message)
    const parseLocation =
      typeof position === 'number' ? getLineCol(text, position) : null
    return {
      chunkPath,
      kindCounts: {},
      issues: ['json_parse_error'],
      parseError: message,
      parseLocation,
      snippet: typeof position === 'number' ? getSnippet(text, position) : null,
      schema: 'unknown',
      storeDirName: store.storeDirName,
      timestampDirName: store.timestampDirName,
    }
  }
}

async function inspectStore(store: StoreRun, target: string | null) {
  const chunks = await readdir(store.rawDir, { withFileTypes: true }).catch(() => [])
  const chunkPaths = chunks
    .filter(
      (entry) =>
        entry.isFile() &&
        (entry.name.endsWith('.txt') || entry.name.endsWith('.error.json')),
    )
    .map((entry) => path.join(store.rawDir, entry.name))
    .sort()

  if (chunkPaths.length === 0) return []

  const failure = store.failurePath
    ? await readFailureSummary(store.failurePath)
    : null
  const failureText = failure ? JSON.stringify(failure) : ''
  const storeMatches =
    !target ||
    includesText(store.storeDirName, target ?? '') ||
    includesText(store.timestampDirName, target ?? '') ||
    includesText(store.storeRoot, target ?? '') ||
    includesText(failureText, target ?? '')

  const analyses: ChunkAnalysis[] = []

  for (const chunkPath of chunkPaths) {
    const rawText = await readFile(chunkPath, 'utf-8')
    const chunkMatches =
      storeMatches ||
      includesText(chunkPath, target ?? '') ||
      includesText(rawText, target ?? '')

    if (!chunkMatches) continue

    analyses.push(await analyzeChunk(chunkPath, store))
  }

  return analyses
}

function printAnalysis(analysis: ChunkAnalysis) {
  const relative = path.relative(AI_ROOT, analysis.chunkPath)
  console.log(`- ${relative}`)
  console.log(`  store: ${analysis.timestampDirName}/${analysis.storeDirName}`)
  console.log(`  schema: ${analysis.schema}`)
  console.log(`  kinds: ${Object.entries(analysis.kindCounts).map(([kind, count]) => `${kind}:${count}`).join(', ') || 'none'}`)
  console.log(`  issues: ${analysis.issues.join(', ')}`)

  if (analysis.logPhase) {
    console.log(`  logPhase: ${analysis.logPhase}`)
  }

  if (analysis.logError) {
    console.log(`  logError: ${analysis.logError}`)
  }

  if (analysis.parseError) {
    console.log(`  parseError: ${analysis.parseError}`)
  }

  if (analysis.parseLocation) {
    console.log(
      `  parseLocation: line ${analysis.parseLocation.line}, column ${analysis.parseLocation.column}`,
    )
  }

  if (analysis.snippet) {
    console.log('  snippet:')
    console.log(analysis.snippet.replace(/\n/g, '\\n'))
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  if (!args.target) {
    printHelp()
    process.exitCode = 1
    return
  }

  const stores = await listStoreRuns(args.outputRoot)
  const analyses: ChunkAnalysis[] = []

  for (const store of stores) {
    const matched = await inspectStore(store, args.target)
    analyses.push(...matched)
  }

  const sorted = analyses
    .filter((analysis) => analysis.issues.length > 0 && !analysis.issues.includes('ok'))
    .sort((left, right) => {
      const leftScore = left.issues.includes('json_parse_error') ? 0 : 1
      const rightScore = right.issues.includes('json_parse_error') ? 0 : 1
      return leftScore - rightScore
    })

  console.log('[inspect:menu-content] target', args.target)
  console.log('[inspect:menu-content] outputRoot', args.outputRoot)
  console.log('[inspect:menu-content] matchedChunks', analyses.length)

  if (args.limit != null) {
    console.log('[inspect:menu-content] limit', args.limit)
  }

  if (analyses.length === 0) {
    console.log('[inspect:menu-content] no matching chunks found')
    process.exitCode = 1
    return
  }

  if (sorted.length === 0) {
    console.log('[inspect:menu-content] matching chunks found, no issues detected')
    return
  }

  const limited = args.limit != null ? sorted.slice(0, args.limit) : sorted
  for (const analysis of limited) {
    printAnalysis(analysis)
  }
}

main().catch((error) => {
  console.error('[inspect:menu-content] failed', error)
  process.exitCode = 1
})

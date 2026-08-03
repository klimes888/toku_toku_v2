import { existsSync, readdirSync } from 'node:fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const GOOGLE_OUTPUTS_ROOT = path.join(REPO_ROOT, 'crawler', 'outputs', 'google_crawler')
const GOOGLE_CONFIG_PATH = path.join(REPO_ROOT, 'crawler', 'src', 'google', 'config.json')
const GOOGLE_CRAWL_SCRIPT = path.join(REPO_ROOT, 'crawler', 'scripts', 'run_google_maps_crawl.sh')

const args = parseArgs(process.argv.slice(2))
const logsRoot = resolvePath(args['logs-root'] || args.logsRoot || GOOGLE_OUTPUTS_ROOT)
const outputRoot = resolvePath(args['output-root'] || args.outputRoot || path.join(GOOGLE_OUTPUTS_ROOT, 'retry'))
const execute = parseBoolean(args.execute || args.run, false)
const dryRun = parseBoolean(args['dry-run'] || args.dryRun, false)
const inputFilter = normalizeText(args['input-file'] || args.inputFile)
const limit = parsePositiveInteger(args.limit)
const urlsFile = normalizeText(args['urls-file'] || args.urlsFile)

async function main() {
  if (!existsSync(logsRoot)) {
    throw new Error(`Missing google crawler outputs root: ${logsRoot}`)
  }

  const logFiles = await findJsonLogs(logsRoot)
  if (logFiles.length === 0) {
    console.log('[google-retry] no logs found', { logsRoot })
    return
  }

  const latestFailuresByInput = new Map()

  for (const logFile of logFiles) {
    const log = await readJsonFile(logFile, null)
    if (!log || !Array.isArray(log.stores)) continue

    const inputFile = normalizeInputFile(log?.config?.input_file)
    if (!inputFile) continue
    if (inputFilter && inputFile !== normalizeInputFile(inputFilter)) {
      continue
    }

    const logOrder = await getLogOrder(logFile, log)

    for (const store of log.stores) {
      if (!store || store.status !== 'failed') continue

      const storeKey = getStoreKey({
        store_id: store.store_id,
        store_url: store.url,
        name: store.store_name,
      })
      if (!storeKey) continue

      const group = latestFailuresByInput.get(inputFile) ?? {
        input_file: inputFile,
        log_files: new Set(),
        stores: new Map(),
      }

      group.log_files.add(logFile)
      group.stores.set(storeKey, {
        index: toInteger(store.index),
        log_file: logFile,
        log_order: logOrder,
        name: normalizeText(store.store_name),
        store_id: normalizeText(store.store_id),
        url: normalizeText(store.url),
        error: normalizeText(store.error),
      })
      latestFailuresByInput.set(inputFile, group)
    }
  }

  if (latestFailuresByInput.size === 0) {
    console.log('[google-retry] no failed stores found', {
      inputFilter: inputFilter ? normalizeInputFile(inputFilter) : null,
      logsRoot,
    })
    return
  }

  const timestamp = formatTimestamp(new Date())
  const runRoot = path.join(outputRoot, timestamp)
  await mkdir(runRoot, { recursive: true })

  const manualUrls = urlsFile
    ? await loadManualUrls(resolvePath(urlsFile))
    : new Map()

  console.log('[google-retry] scan completed', {
    groups: latestFailuresByInput.size,
    logsRoot,
    runRoot,
  })

  for (const [inputFile, group] of latestFailuresByInput.entries()) {
    const sourceListupPath = resolveSourceListupPath(inputFile)
    if (!existsSync(sourceListupPath)) {
      console.warn('[google-retry] skipped group: missing source list-up file', {
        inputFile,
        sourceListupPath,
      })
      continue
    }

    const sourceListup = await readJsonFile(sourceListupPath, null)
    const sourceStores = Array.isArray(sourceListup?.stores) ? sourceListup.stores : []
    const selected = applyManualUrls(
      selectFailedStores({
        failures: Array.from(group.stores.values()),
        limit,
        stores: sourceStores,
      }),
      manualUrls,
    )

    if (selected.length === 0) {
      console.log('[google-retry] skipped group: no selectable failures', {
        inputFile,
        sourceListupPath,
      })
      continue
    }

    if (execute) {
      const missingUrls = selected.filter((store) => !normalizeText(store.google_url))
      if (missingUrls.length > 0) {
        throw new Error(
          `Missing manual google_url for ${missingUrls.length} store(s) in ${inputFile}: ${missingUrls
            .map((store) => normalizeText(store.name) || normalizeText(store.store_id) || 'unknown')
            .join(', ')}`,
        )
      }
    }

    const groupKey = sanitizeSegment(
      path.basename(inputFile, path.extname(inputFile)) || 'google-retry',
    )
    const groupDir = path.join(runRoot, groupKey)
    await mkdir(groupDir, { recursive: true })

    const retryListupPath = path.join(groupDir, path.basename(inputFile))
    const retryConfigPath = path.join(groupDir, 'google.retry.config.json')
    const manifestPath = path.join(groupDir, 'retry.manifest.json')

    const retryListup = {
      ...sourceListup,
      generated_at: new Date().toISOString(),
      retry_source: {
        input_file: inputFile,
        log_files: Array.from(group.log_files).sort(),
        original_store_count: sourceStores.length,
      },
      stores: selected,
    }
    await writeJson(retryListupPath, retryListup)

    const baseConfig = await readJsonFile(GOOGLE_CONFIG_PATH, {})
    const retryConfig = {
      ...baseConfig,
      input_file: toRelativePath(retryListupPath),
      start: 1,
      end: selected.length,
    }
    await writeJson(retryConfigPath, retryConfig)

    const manifest = {
      created_at: new Date().toISOString(),
      input_file: inputFile,
      log_files: Array.from(group.log_files).sort(),
      retry_config: toRelativePath(retryConfigPath),
      retry_listup: toRelativePath(retryListupPath),
      selected_count: selected.length,
      selected_stores: selected.map((store) => ({
        index: store._source_index ?? null,
        name: store.name ?? null,
        store_id: store.store_id ?? null,
        store_url: store.store_url ?? null,
        error: store._retry_error ?? null,
      })),
      source_listup: toRelativePath(sourceListupPath),
    }
    await writeJson(manifestPath, manifest)

    console.log('[google-retry] group prepared', {
      inputFile,
      selected: selected.length,
      groupDir,
      retryConfig: retryConfigPath,
    })

    if (dryRun) {
      continue
    }

    if (execute) {
      await runCrawler({
        configPath: retryConfigPath,
        start: 1,
        end: selected.length,
      })
    }
  }

  console.log('[google-retry] completed', {
    dryRun,
    execute,
    runRoot,
  })
}

function applyManualUrls(stores, manualUrls) {
  if (!(manualUrls instanceof Map) || manualUrls.size === 0) {
    return stores
  }

  return stores.map((store, index) => {
    const candidates = [
      normalizeText(store.store_id),
      normalizeText(store.name),
      String(index + 1),
    ].filter(Boolean)

    for (const candidate of candidates) {
      const url = manualUrls.get(candidate)
      if (normalizeText(url)) {
        return {
          ...store,
          google_url: url.trim(),
          manual_google_url: true,
        }
      }
    }

    return store
  })
}

async function runCrawler(args) {
  const child = spawn(
    'bash',
    [GOOGLE_CRAWL_SCRIPT, args.configPath, '--start', String(args.start), '--end', String(args.end)],
    {
      cwd: REPO_ROOT,
      env: process.env,
      stdio: 'inherit',
    },
  )

  await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code) => {
      if (code === 0) {
        resolve(undefined)
        return
      }
      reject(new Error(`google crawl retry failed with exit code ${code}`))
    })
  })
}

function selectFailedStores(args) {
  const selected = []
  const seen = new Set()
  const byIndex = new Map(args.stores.map((store, index) => [index + 1, store]))
  const byKey = new Map(
    args.stores.map((store, index) => [getStoreKey(store) || String(index + 1), store]),
  )

  const sortedFailures = [...args.failures]
    .filter((failure) => Number.isInteger(failure.index) && failure.index > 0)
    .sort((left, right) => {
      if (left.log_order !== right.log_order) {
        return left.log_order - right.log_order
      }
      return left.index - right.index
    })

  for (const failure of sortedFailures) {
    const indexKey = byIndex.get(failure.index)
    const keyKey = byKey.get(
      getStoreKey({
        store_id: failure.store_id,
        store_url: failure.url,
        name: failure.name,
      }),
    )

    const store = indexKey ?? keyKey
    if (!store) continue

    const dedupeKey = getStoreKey(store)
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)

    selected.push({
      ...store,
      _source_index: failure.index,
      _retry_error: failure.error,
    })
  }

  if (Number.isInteger(args.limit) && args.limit > 0) {
    return selected.slice(0, args.limit)
  }

  return selected
}

async function findJsonLogs(rootDir) {
  const results = []
  await walk(rootDir, results)
  results.sort((left, right) => {
    if (left.order !== right.order) {
      return left.order - right.order
    }
    return left.path.localeCompare(right.path)
  })
  return results.map((entry) => entry.path)
}

async function walk(currentDir, results) {
  const entries = await readdir(currentDir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(currentDir, entry.name)
    if (entry.isDirectory()) {
      await walk(fullPath, results)
      continue
    }

    if (entry.isFile() && /^crawl_.*\.json$/.test(entry.name)) {
      const fileStat = await stat(fullPath)
      results.push({
        path: fullPath,
        order: fileStat.mtimeMs,
      })
    }
  }
}

async function readJsonFile(filePath, fallback) {
  try {
    const text = await readFile(filePath, 'utf-8')
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

async function loadManualUrls(filePath) {
  if (!existsSync(filePath)) {
    throw new Error(`Missing manual urls file: ${filePath}`)
  }

  const text = await readFile(filePath, 'utf-8')
  const parsed = JSON.parse(text)
  const map = new Map()

  const addEntry = (key, url) => {
    const normalizedKey = normalizeText(key)
    const normalizedUrl = normalizeText(url)
    if (!normalizedKey || !normalizedUrl) return
    map.set(normalizedKey, normalizedUrl)
  }

  if (Array.isArray(parsed)) {
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue
      addEntry(entry.store_id ?? entry.id ?? entry.index, entry.url ?? entry.google_url)
      addEntry(entry.name, entry.url ?? entry.google_url)
    }
    return map
  }

  if (parsed && typeof parsed === 'object') {
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string') {
        addEntry(key, value)
      } else if (value && typeof value === 'object') {
        addEntry(key, value.url ?? value.google_url)
        addEntry(value.store_id ?? value.id ?? value.index, value.url ?? value.google_url)
        addEntry(value.name, value.url ?? value.google_url)
      }
    }
  }

  return map
}

async function writeJson(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf-8')
}

function parseArgs(argv) {
  const parsed = {}
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token?.startsWith('--')) continue

    const [rawKey, inlineValue] = token.slice(2).split('=', 2)
    const key = rawKey?.trim()
    if (!key) continue

    if (inlineValue != null) {
      parsed[key] = inlineValue
      continue
    }

    const nextValue = argv[index + 1]
    if (!nextValue || nextValue.startsWith('--')) {
      parsed[key] = 'true'
      continue
    }

    parsed[key] = nextValue
    index += 1
  }
  return parsed
}

function parseBoolean(value, fallback) {
  if (value == null || value === '') return fallback
  return String(value).toLowerCase() === 'true'
}

function parsePositiveInteger(value) {
  if (value == null || value === '') return null
  const next = Number.parseInt(String(value), 10)
  return Number.isInteger(next) && next > 0 ? next : null
}

function toInteger(value) {
  const next = Number.parseInt(String(value), 10)
  return Number.isFinite(next) ? next : null
}

function normalizeText(value) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function normalizeInputFile(value) {
  const normalized = normalizeText(value)
  if (!normalized) return ''
  return toRelativePath(resolvePath(normalized))
}

function sanitizeSegment(value) {
  return (
    String(value)
      .trim()
      .replace(/[^\w.-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 120) || 'retry'
  )
}

function resolvePath(value) {
  if (path.isAbsolute(value)) return value
  return path.join(REPO_ROOT, value)
}

function resolveSourceListupPath(inputFile) {
  const normalized = normalizeText(inputFile)
  if (!normalized) return ''
  const directPath = resolvePath(normalized)
  if (existsSync(directPath)) {
    return directPath
  }

  const latestDir = resolveLatestDatedDir(path.dirname(directPath))
  if (latestDir) {
    const candidate = path.join(latestDir, path.basename(directPath))
    if (existsSync(candidate)) {
      return candidate
    }
  }

  return directPath
}

function toRelativePath(filePath) {
  return path.relative(REPO_ROOT, filePath).split(path.sep).join('/')
}

function getStoreKey(store) {
  return (
    normalizeText(store?.store_id) ||
    normalizeText(store?.store_url) ||
    normalizeText(store?.name) ||
    ''
  )
}

function resolveLatestDatedDir(rootDir) {
  if (!existsSync(rootDir)) {
    return null
  }

  const entries = []
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    if (/^\d{8}_\d{6}$/.test(entry.name)) {
      entries.push(entry.name)
    }
  }

  if (entries.length === 0) {
    return null
  }

  entries.sort()
  return path.join(rootDir, entries[entries.length - 1])
}

async function getLogOrder(logFile, log) {
  const parsed = log?.start_time ? Date.parse(log.start_time) : Number.NaN
  if (Number.isFinite(parsed)) {
    return parsed
  }

  try {
    const fileStat = await stat(logFile)
    return fileStat.mtimeMs
  } catch {
    return 0
  }
}

function formatTimestamp(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
    '_',
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds()),
  ].join('')
}

main().catch((error) => {
  console.error('[google-retry] failed', {
    error: error instanceof Error ? error.message : String(error),
  })
  process.exitCode = 1
})

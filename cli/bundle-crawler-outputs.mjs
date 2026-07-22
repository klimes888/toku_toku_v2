import { existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const CRAWLER_OUTPUTS_ROOT = path.join(REPO_ROOT, 'crawler', 'outputs')
const BUNDLED_ROOT = path.join(CRAWLER_OUTPUTS_ROOT, 'bundled')

const DATASETS = [
  'dataization',
  'extract',
  'google_extract',
  'google_images',
  'cleanup-images',
]

const args = parseArgs(process.argv.slice(2))
const bundleKey = normalizePathSegment(args['bundle-key'] || args.bundleKey)
const timestamp = normalizeTimestamp(args.timestamp) || formatTimestamp(new Date())
const dryRun = args['dry-run'] === 'true' || args.dryRun === 'true'

if (!bundleKey) {
  console.error('[crawler-bundle] failed', {
    error: 'Missing required --bundle-key',
  })
  process.exitCode = 1
} else {
  main().catch((error) => {
    console.error('[crawler-bundle] failed', {
      error: error instanceof Error ? error.message : String(error),
    })
    process.exitCode = 1
  })
}

async function main() {
  if (!existsSync(CRAWLER_OUTPUTS_ROOT)) {
    throw new Error(`Missing crawler outputs root: ${CRAWLER_OUTPUTS_ROOT}`)
  }

  const bundleRoot = path.join(BUNDLED_ROOT, bundleKey)
  const manifest = {
    bundle_key: bundleKey,
    dry_run: dryRun,
    generated_at: new Date().toISOString(),
    output_root: toRelativePath(bundleRoot),
    timestamp,
    datasets: {},
  }

  console.log('[crawler-bundle] started', {
    bundleKey,
    dryRun,
    outputRoot: bundleRoot,
    timestamp,
  })

  for (const dataset of DATASETS) {
    const result = await bundleDataset({
      bundleRoot,
      dataset,
      dryRun,
      timestamp,
    })
    manifest.datasets[dataset] = result
  }

  if (!dryRun) {
    await mkdir(bundleRoot, { recursive: true })
    await writeFile(
      path.join(bundleRoot, 'manifest.json'),
      `${JSON.stringify(manifest, null, 2)}\n`,
      'utf-8',
    )
  }

  console.log('[crawler-bundle] completed', {
    bundleKey,
    copied: sumDatasetStat(manifest.datasets, 'copied'),
    dryRun,
    skipped: sumDatasetStat(manifest.datasets, 'skipped'),
    timestamp,
  })
}

async function bundleDataset({ bundleRoot, dataset, dryRun, timestamp }) {
  const datasetRoot = path.join(CRAWLER_OUTPUTS_ROOT, dataset)
  const targetRunRoot = path.join(bundleRoot, dataset, timestamp)
  const sourceRuns = await listDatedDirectories(datasetRoot)
  const result = {
    copied: 0,
    dataset,
    skipped: 0,
    source_runs: sourceRuns.map((dirPath) => path.basename(dirPath)),
    target_run: timestamp,
  }
  const seenTargetFiles = new Set()

  if (sourceRuns.length === 0) {
    console.log('[crawler-bundle] dataset skipped: no dated runs', {
      dataset,
    })
    return result
  }

  for (const sourceRunRoot of sourceRuns) {
    const files = await listFiles(sourceRunRoot)
    const sourceRun = path.basename(sourceRunRoot)

    for (const sourceFile of files) {
      const relativePath = path.relative(sourceRunRoot, sourceFile)
      const targetFile = path.join(targetRunRoot, relativePath)
      const targetKey = toPosixPath(path.relative(targetRunRoot, targetFile))

      if (seenTargetFiles.has(targetKey) || existsSync(targetFile)) {
        result.skipped += 1
        continue
      }

      seenTargetFiles.add(targetKey)
      result.copied += 1

      if (dryRun) {
        continue
      }

      await mkdir(path.dirname(targetFile), { recursive: true })
      await copyFile(sourceFile, targetFile)
    }

    console.log('[crawler-bundle] source run processed', {
      copied: result.copied,
      dataset,
      skipped: result.skipped,
      sourceRun,
    })
  }

  return result
}

async function listDatedDirectories(rootDir) {
  if (!existsSync(rootDir)) return []

  const entries = await readdir(rootDir, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
    .map((entry) => path.join(rootDir, entry.name))
    .sort((left, right) => path.basename(right).localeCompare(path.basename(left)))
}

async function listFiles(rootDir) {
  const entries = await readdir(rootDir, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const entryPath = path.join(rootDir, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await listFiles(entryPath)))
      continue
    }

    if (!entry.isFile()) {
      continue
    }

    const fileStat = await stat(entryPath)
    if (fileStat.size < 0) {
      continue
    }

    files.push(entryPath)
  }

  return files.sort()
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

function normalizePathSegment(value) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/^\/+|\/+$/g, '')
}

function normalizeTimestamp(value) {
  if (typeof value !== 'string') return ''
  const normalized = value.trim()
  return /^\d{8}_\d{6}$/.test(normalized) ? normalized : ''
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

function toRelativePath(filePath) {
  return toPosixPath(path.relative(REPO_ROOT, filePath))
}

function toPosixPath(value) {
  return value.split(path.sep).join('/')
}

function sumDatasetStat(datasets, key) {
  return Object.values(datasets).reduce((sum, dataset) => {
    const value = dataset?.[key]
    return sum + (typeof value === 'number' ? value : 0)
  }, 0)
}

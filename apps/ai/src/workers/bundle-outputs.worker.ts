import { cp, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

type BundleOutputsRunOptions = {
  bundleKey?: string
}

type DatasetSummary = {
  copied: number
  dataset: string
  skipped: number
  source_runs: string[]
  target_run: string
}

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const OUTPUTS_ROOT = path.join(AI_ROOT, 'outputs')
const BUNDLED_OUTPUTS_ROOT = path.join(OUTPUTS_ROOT, 'bundled')

export async function runBundleOutputsWorker(options: BundleOutputsRunOptions = {}) {
  const bundleKey = normalizeText(options.bundleKey) ?? 'latest'
  const timestamp = formatTimestamp(new Date())
  const bundleRoot = path.join(BUNDLED_OUTPUTS_ROOT, bundleKey)
  const startedAt = new Date().toISOString()

  await mkdir(bundleRoot, { recursive: true })

  const datasetNames = await listBundleableDatasets()
  const datasetSummaries: Record<string, DatasetSummary> = {}

  console.log('[bundle-outputs] worker started', {
    bundleKey,
    bundleRoot,
    datasetNames,
    timestamp,
  })

  for (const datasetName of datasetNames) {
    const datasetRoot = path.join(OUTPUTS_ROOT, datasetName)
    const runDirNames = await listRunDirNamesDescending(datasetRoot)

    if (runDirNames.length === 0) {
      continue
    }

    const targetRunRoot = path.join(bundleRoot, datasetName, timestamp)
    await mkdir(targetRunRoot, { recursive: true })

    let copied = 0
    let skipped = 0

    for (const runDirName of runDirNames) {
      const sourceRunRoot = path.join(datasetRoot, runDirName)
      const relativeFiles = await listRelativeFiles(sourceRunRoot)

      for (const relativeFile of relativeFiles) {
        const sourceFile = path.join(sourceRunRoot, relativeFile)
        const targetFile = path.join(targetRunRoot, relativeFile)

        if (await pathExists(targetFile)) {
          skipped += 1
          continue
        }

        await mkdir(path.dirname(targetFile), { recursive: true })
        await cp(sourceFile, targetFile)
        copied += 1
      }
    }

    const manifest = {
      bundle_key: bundleKey,
      dataset: datasetName,
      generated_at: startedAt,
      source_root: path.relative(AI_ROOT, datasetRoot),
      source_runs: runDirNames,
      target_root: path.relative(AI_ROOT, targetRunRoot),
      copied,
      skipped,
    }

    await writeJson(path.join(targetRunRoot, 'manifest.json'), manifest)

    datasetSummaries[datasetName] = {
      copied,
      dataset: datasetName,
      skipped,
      source_runs: runDirNames,
      target_run: timestamp,
    }

    console.log('[bundle-outputs] dataset bundled', {
      dataset: datasetName,
      copied,
      skipped,
      sourceRuns: runDirNames.length,
      targetRun: timestamp,
    })
  }

  const result = {
    bundle_key: bundleKey,
    generated_at: startedAt,
    output_root: path.relative(AI_ROOT, bundleRoot),
    timestamp,
    datasets: datasetSummaries,
  }

  await writeJson(path.join(bundleRoot, 'manifest.json'), result)
  console.log('[bundle-outputs] worker completed', result)
  return result
}

async function listBundleableDatasets(): Promise<string[]> {
  const entries = await readdir(OUTPUTS_ROOT, { withFileTypes: true })
  const datasetNames: string[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue
    }

    if (entry.name === 'bundled' || entry.name === 'bundle') {
      continue
    }

    const runDirNames = await listRunDirNamesDescending(path.join(OUTPUTS_ROOT, entry.name))
    if (runDirNames.length > 0) {
      datasetNames.push(entry.name)
    }
  }

  return datasetNames.sort()
}

async function listRunDirNamesDescending(datasetRoot: string): Promise<string[]> {
  try {
    const entries = await readdir(datasetRoot, { withFileTypes: true })
    return entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort((left, right) => right.localeCompare(left))
  } catch {
    return []
  }
}

async function listRelativeFiles(rootDir: string): Promise<string[]> {
  const results: string[] = []
  await walkRelativeFiles(rootDir, '', results)
  return results.sort()
}

async function walkRelativeFiles(rootDir: string, relativeDir: string, results: string[]): Promise<void> {
  const currentDir = relativeDir ? path.join(rootDir, relativeDir) : rootDir
  const entries = await readdir(currentDir, { withFileTypes: true })

  for (const entry of entries) {
    const nextRelative = relativeDir ? path.join(relativeDir, entry.name) : entry.name

    if (entry.isDirectory()) {
      await walkRelativeFiles(rootDir, nextRelative, results)
      continue
    }

    if (entry.isFile()) {
      results.push(nextRelative)
    }
  }
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await stat(targetPath)
    return true
  } catch {
    return false
  }
}

async function writeJson(filePath: string, value: unknown): Promise<void> {
  await writeFile(filePath, JSON.stringify(value, null, 2), 'utf-8')
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  return text.length > 0 ? text : null
}

function formatTimestamp(date: Date): string {
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  return `${year}${month}${day}_${hour}${minute}${second}`
}

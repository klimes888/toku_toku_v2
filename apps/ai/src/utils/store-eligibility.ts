import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')
const DEFAULT_STORE_CONTENTS_ROOT = path.join(AI_ROOT, 'outputs/store_contents')

type StoreContentEligibilityPayload = {
  is_izakaya?: boolean | null
  is_izakaya_confidence_score?: number | null
  is_izakaya_reason_en?: string | null
  store_ref?: {
    store_id?: string | null
    tabelog_store_id?: string | null
  } | null
}

export type NonIzakayaStoreSkipRecord = {
  confidence_score: number | null
  is_izakaya: false
  reason_en: string | null
  source_path: string
  store_dir_name: string
  store_id: string | null
  tabelog_store_id: string | null
}

export type NonIzakayaStoreSkipReport = {
  skippedStores: NonIzakayaStoreSkipRecord[]
  sourceRoot: string | null
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  return text.length > 0 ? text : null
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const content = await readFile(filePath, 'utf-8')
    return JSON.parse(content) as T
  } catch {
    return fallback
  }
}

async function resolveLatestRunRoot(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return null
    }

    const latestDir = datedDirs[datedDirs.length - 1]
    return latestDir ? path.join(rootDir, latestDir) : null
  } catch {
    return null
  }
}

export async function loadLatestNonIzakayaStoreSkipReport(args: {
  rootDir?: string
} = {}): Promise<NonIzakayaStoreSkipReport> {
  const sourceRoot = await resolveLatestRunRoot(
    args.rootDir ?? DEFAULT_STORE_CONTENTS_ROOT,
  )

  if (!sourceRoot) {
    return {
      skippedStores: [],
      sourceRoot: null,
    }
  }

  const entries = await readdir(sourceRoot, { withFileTypes: true })
  const storeDirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const skippedStores = (
    await Promise.all(
      storeDirs.map(async (storeDirName) => {
        const sourcePath = path.join(
          sourceRoot,
          storeDirName,
          'store_content.ai.json',
        )
        const payload = await readJsonFile<StoreContentEligibilityPayload | null>(
          sourcePath,
          null,
        )

        if (payload?.is_izakaya !== false) {
          return null
        }

        return {
          confidence_score:
            typeof payload.is_izakaya_confidence_score === 'number' &&
            Number.isFinite(payload.is_izakaya_confidence_score)
              ? Math.min(1, Math.max(0, payload.is_izakaya_confidence_score))
              : null,
          is_izakaya: false,
          reason_en: normalizeText(payload.is_izakaya_reason_en),
          source_path: sourcePath,
          store_dir_name: storeDirName,
          store_id: normalizeText(payload.store_ref?.store_id),
          tabelog_store_id: normalizeText(payload.store_ref?.tabelog_store_id),
        } satisfies NonIzakayaStoreSkipRecord
      }),
    )
  ).filter((record): record is NonIzakayaStoreSkipRecord => record != null)

  return {
    skippedStores,
    sourceRoot,
  }
}

export function filterNonIzakayaStoreSkipReport(
  report: NonIzakayaStoreSkipReport,
  storeDirNames: string[],
): NonIzakayaStoreSkipReport {
  if (report.skippedStores.length === 0 || storeDirNames.length === 0) {
    return {
      skippedStores: [],
      sourceRoot: report.sourceRoot,
    }
  }

  const allowed = new Set(storeDirNames)
  return {
    skippedStores: report.skippedStores.filter((record) =>
      allowed.has(record.store_dir_name),
    ),
    sourceRoot: report.sourceRoot,
  }
}

export function buildNonIzakayaStoreDirNameSet(report: NonIzakayaStoreSkipReport) {
  return new Set(report.skippedStores.map((record) => record.store_dir_name))
}

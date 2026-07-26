import { stat } from 'node:fs/promises'
import path from 'node:path'

export const INPUT_BUNDLE_ROOT_NAME = 'bundle'
export const OUTPUT_BUNDLE_ROOT_NAME = 'bundled'

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await stat(targetPath)
    return true
  } catch {
    return false
  }
}

export async function resolveBundleInputDataRoot(
  repoRoot: string,
  bundleKey?: string,
): Promise<string | null> {
  if (!bundleKey) {
    return null
  }

  const target = path.join(
    repoRoot,
    'apps/ai/inputs',
    INPUT_BUNDLE_ROOT_NAME,
    bundleKey,
    'input-data',
  )

  return (await pathExists(target)) ? target : null
}

export async function resolveBundleSnapshotRoot(
  repoRoot: string,
  bundleKey?: string,
): Promise<string | null> {
  if (!bundleKey) {
    return null
  }

  const target = path.join(
    repoRoot,
    'apps/ai/inputs',
    INPUT_BUNDLE_ROOT_NAME,
    bundleKey,
    'snapshot',
  )

  return (await pathExists(target)) ? target : null
}

export function resolveBundledOutputDatasetRoot(
  aiRoot: string,
  datasetName: string,
  bundleKey?: string,
): string {
  if (!bundleKey) {
    return path.join(aiRoot, 'outputs', datasetName)
  }

  return path.join(
    aiRoot,
    'outputs',
    OUTPUT_BUNDLE_ROOT_NAME,
    bundleKey,
    datasetName,
  )
}

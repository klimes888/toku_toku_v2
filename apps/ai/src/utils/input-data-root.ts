import { readdir } from 'node:fs/promises'
import path from 'node:path'

export const INPUT_DATA_DIR_NAME = 'input_data'

export async function resolveLatestDatedDirectory(rootDir: string): Promise<string | null> {
  try {
    const entries = await readdir(rootDir, { withFileTypes: true })
    const datedDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
      .map((entry) => entry.name)
      .sort()

    if (datedDirs.length === 0) {
      return null
    }

    return path.join(rootDir, datedDirs[datedDirs.length - 1] as string)
  } catch {
    return null
  }
}

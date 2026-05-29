import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const SERVER_ROOT = path.resolve(__dirname, '..', '..')
const REPO_ROOT = path.resolve(SERVER_ROOT, '..', '..')
const INPUTS_ROOT = path.resolve(__dirname)

function timestampDirName() {
  const date = new Date()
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

async function pathExists(targetPath) {
  try {
    await fs.access(targetPath)
    return true
  } catch {
    return false
  }
}

async function resolveLatestDatedDir(rootDir) {
  if (!(await pathExists(rootDir))) {
    return null
  }

  const entries = await fs.readdir(rootDir, { withFileTypes: true })
  const datedDirs = entries
    .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()

  if (datedDirs.length === 0) {
    return null
  }

  return path.join(rootDir, datedDirs[datedDirs.length - 1])
}

async function resolveLatestDatedDirOrRoot(rootDir) {
  const latestDir = await resolveLatestDatedDir(rootDir)
  return latestDir ?? rootDir
}

async function ensureSymlink(targetPath, linkPath) {
  await fs.mkdir(path.dirname(linkPath), { recursive: true })

  try {
    await fs.lstat(linkPath)
    await fs.rm(linkPath, { recursive: true, force: true })
  } catch {}

  await fs.symlink(targetPath, linkPath, 'dir')
}

async function main() {
  const runDir = path.join(INPUTS_ROOT, timestampDirName())
  await fs.mkdir(runDir, { recursive: true })

  const sources = {
    dataization: await resolveLatestDatedDir(
      path.join(REPO_ROOT, 'crawler/outputs/dataization'),
    ),
    extract: await resolveLatestDatedDir(
      path.join(REPO_ROOT, 'crawler/outputs/extract'),
    ),
    'cleanup-images': await resolveLatestDatedDir(
      path.join(REPO_ROOT, 'crawler/outputs/cleanup-images'),
    ),
    'google-extract': await resolveLatestDatedDir(
      path.join(REPO_ROOT, 'crawler/outputs/google_extract'),
    ),
    'google-images': await resolveLatestDatedDir(
      path.join(REPO_ROOT, 'crawler/outputs/google_images'),
    ),
    'ai-translation': await resolveLatestDatedDirOrRoot(
      path.join(REPO_ROOT, 'apps/ai/outputs/store_contents'),
    ),
    'ai-categorization': await resolveLatestDatedDirOrRoot(
      path.join(REPO_ROOT, 'apps/ai/outputs/categorization'),
    ),
  }

  const manifest = {
    generated_at: new Date().toISOString(),
    run_dir: runDir,
    links: {},
  }

  for (const [name, targetPath] of Object.entries(sources)) {
    const exists = targetPath ? await pathExists(targetPath) : false
    manifest.links[name] = {
      target: targetPath,
      exists,
    }

    if (!exists || !targetPath) {
      continue
    }

    await ensureSymlink(targetPath, path.join(runDir, name))
  }

  await fs.writeFile(
    path.join(runDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf-8',
  )

  process.stdout.write(`${runDir}\n`)
}

await main()

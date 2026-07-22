import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const CRAWLER_OUTPUTS_ROOT = path.join(REPO_ROOT, 'crawler', 'outputs')
const SERVER_PACKAGE_JSON = path.join(REPO_ROOT, 'apps', 'server', 'package.json')
const requireFromServer = createRequire(SERVER_PACKAGE_JSON)
const { S3Client, PutObjectCommand, HeadBucketCommand } = requireFromServer('@aws-sdk/client-s3')

loadDotenvIfPresent(path.join(REPO_ROOT, 'apps', 'server', '.env'))
loadDotenvIfPresent(path.join(REPO_ROOT, 'apps', 'server', '.env.local'))

const args = parseArgs(process.argv.slice(2))
const key = args.key || formatTimestamp(new Date())
const bucket = process.env.S3_BUCKET?.trim() || 'dev-toku-toku-data'
const endpoint = process.env.S3_ENDPOINT?.trim() || process.env.S3_PUBLIC_BASE_URL?.trim() || 'http://localhost:9000'
const accessKeyId = process.env.S3_ACCESS_KEY?.trim() || 'minio'
const secretAccessKey = process.env.S3_SECRET_KEY?.trim() || 'minio123'
const region = process.env.S3_REGION?.trim() || 'ap-northeast-2'
const forcePathStyle = parseBoolean(process.env.S3_FORCE_PATH_STYLE, true)
const prefix = args.prefix || `crawler-outputs/${key}`
const concurrency = Math.max(1, Number(args.concurrency || 8))

async function main() {
  if (!existsSync(CRAWLER_OUTPUTS_ROOT)) {
    throw new Error(`Missing crawler outputs root: ${CRAWLER_OUTPUTS_ROOT}`)
  }

  const files = await listFiles(CRAWLER_OUTPUTS_ROOT)
  if (files.length === 0) {
    console.log('[crawler-upload] no files found', { root: CRAWLER_OUTPUTS_ROOT })
    return
  }

  const client = new S3Client({
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    endpoint,
    forcePathStyle,
    region,
  })

  await ensureBucketReachable(client, bucket)

  console.log('[crawler-upload] started', {
    bucket,
    concurrency,
    endpoint,
    files: files.length,
    key,
    prefix,
    root: CRAWLER_OUTPUTS_ROOT,
  })

  let uploaded = 0
  let bytesUploaded = 0

  await runWithConcurrency(files, concurrency, async (filePath, index) => {
    const relativePath = path.relative(CRAWLER_OUTPUTS_ROOT, filePath)
    const objectKey = toPosixPath(path.join(prefix, relativePath))
    const fileStat = await stat(filePath)
    const contentType = guessContentType(filePath)

    await client.send(
      new PutObjectCommand({
        Body: createReadStream(filePath),
        Bucket: bucket,
        ContentLength: fileStat.size,
        ContentType: contentType,
        Key: objectKey,
        Metadata: {
          source_relative_path: toPosixPath(relativePath),
          uploaded_at: new Date().toISOString(),
        },
      }),
    )

    uploaded += 1
    bytesUploaded += fileStat.size

    console.log('[crawler-upload] uploaded file', {
      current: index + 1,
      key: objectKey,
      size: fileStat.size,
      total: files.length,
    })
  })

  const manifest = {
    bucket,
    bytes_uploaded: bytesUploaded,
    file_count: uploaded,
    generated_at: new Date().toISOString(),
    key,
    prefix,
    root: 'crawler/outputs',
    sample_files: files.slice(0, 20).map((filePath) => toPosixPath(path.relative(CRAWLER_OUTPUTS_ROOT, filePath))),
  }

  const manifestBody = JSON.stringify(manifest, null, 2)
  const manifestKey = `${prefix}/manifest.json`

  await client.send(
    new PutObjectCommand({
      Body: manifestBody,
      Bucket: bucket,
      ContentType: 'application/json',
      Key: manifestKey,
      Metadata: {
        checksum_sha1: createHash('sha1').update(manifestBody).digest('hex'),
      },
    }),
  )

  console.log('[crawler-upload] completed', {
    bucket,
    bytesUploaded,
    fileCount: uploaded,
    manifestKey,
    prefix,
  })
}

async function ensureBucketReachable(client, bucketName) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucketName }))
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Unable to access bucket "${bucketName}" at ${endpoint}: ${message}`)
  }
}

async function listFiles(rootDir) {
  const entries = await readdir(rootDir, { withFileTypes: true })
  const files = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(rootDir, entry.name)
      if (entry.isDirectory()) {
        return listFiles(entryPath)
      }
      if (!entry.isFile()) {
        return []
      }
      return [entryPath]
    }),
  )

  return files.flat().sort()
}

async function runWithConcurrency(items, limit, worker) {
  let nextIndex = 0

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const currentIndex = nextIndex
      nextIndex += 1
      const item = items[currentIndex]
      if (item == null) return
      await worker(item, currentIndex)
    }
  })

  await Promise.all(runners)
}

function parseArgs(argv) {
  const parsed = {}

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token?.startsWith('--')) continue

    const [rawKey, inlineValue] = token.slice(2).split('=', 2)
    const keyName = rawKey?.trim()
    if (!keyName) continue

    if (inlineValue != null) {
      parsed[keyName] = inlineValue
      continue
    }

    const nextValue = argv[index + 1]
    if (!nextValue || nextValue.startsWith('--')) {
      parsed[keyName] = 'true'
      continue
    }

    parsed[keyName] = nextValue
    index += 1
  }

  return parsed
}

function loadDotenvIfPresent(filePath) {
  if (!existsSync(filePath)) return

  const content = readFileSync(filePath, 'utf-8')
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
    if (!match) continue

    const keyName = match[1]
    if (!keyName || process.env[keyName] != null) continue

    let value = match[2] ?? ''
    value = value.trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    process.env[keyName] = value
  }
}

function parseBoolean(value, fallback) {
  if (value == null || value === '') return fallback
  return value.toLowerCase() === 'true'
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

function toPosixPath(value) {
  return value.split(path.sep).join('/')
}

function guessContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase()

  switch (ext) {
    case '.json':
      return 'application/json'
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.png':
      return 'image/png'
    case '.webp':
      return 'image/webp'
    case '.gif':
      return 'image/gif'
    case '.svg':
      return 'image/svg+xml'
    case '.txt':
    case '.md':
      return 'text/plain; charset=utf-8'
    case '.html':
      return 'text/html; charset=utf-8'
    default:
      return 'application/octet-stream'
  }
}

main().catch((error) => {
  console.error('[crawler-upload] failed', {
    error: error instanceof Error ? error.message : String(error),
  })
  process.exitCode = 1
})

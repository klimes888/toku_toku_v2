import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildCompactCategoryIndex, normalizeCategorySelection } from '../services/preprocess.service'
import { drink_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/drink_categories'
import { food_category } from '../../../server/src/app/(payload)/admin/seed/data/categories/food_categories'
import type {
  MenuContentMenuCategoryItem,
  MenuGroupOutputItem,
  MenuOutputItem,
  MenusOutput,
  MenuGroupsOutput,
} from '../types/menu-content.types'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const AI_ROOT = path.resolve(dirname, '../..')

type CliArgs = {
  dryRun: boolean
  rawPath: string | null
}

type CompactMenuRow = [
  'm',
  string,
  string,
  unknown,
  unknown,
  string,
  string,
  string,
  string,
  string,
  string,
  unknown,
]

type CompactMenuGroupRow = [
  'g',
  string,
  string | null,
  string,
  string,
  string,
  string,
  string,
  string,
]

type RawPayload = {
  items?: Array<CompactMenuRow | CompactMenuGroupRow>
}

function asText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function asNumber(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/,/g, '').trim())
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function resolveInputPath(value: string) {
  if (path.isAbsolute(value)) {
    return path.resolve(value)
  }

  const repoRoot = path.resolve(AI_ROOT, '../..')
  if (value.startsWith('apps/ai/') || value.startsWith('apps\\ai\\')) {
    return path.resolve(repoRoot, value)
  }

  return path.resolve(value)
}

function getOutputRoot() {
  return path.join(AI_ROOT, 'outputs/categorization')
}

function toCategoryCandidates(
  items: Array<{
    name: { en: string; ja: string; ko: string }
    path: string
    slug: string
  }>,
) {
  return items.map((item) => ({
    full_path: item.path,
    label: item.name.ja || item.name.en || item.slug,
    slug: item.slug,
  }))
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    dryRun: false,
    rawPath: null,
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (!arg) continue
    const next = argv[index + 1]

    if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    }

    if (arg === '--') {
      continue
    }

    if (arg === '--dry-run') {
      args.dryRun = true
      continue
    }

    if (arg === '--raw') {
      if (!next) throw new Error('Missing value for --raw')
      args.rawPath = resolveInputPath(next)
      index += 1
      continue
    }

    if (!arg.startsWith('-') && !args.rawPath) {
      args.rawPath = resolveInputPath(arg)
      continue
    }

    throw new Error(`Unknown option: ${arg}`)
  }

  return args
}

function printHelp() {
  console.log([
    'Usage: pnpm repair:menu-content [--raw <path>] [--dry-run]',
    '',
    'Without --raw, scans the latest apps/ai/outputs/categorization/<timestamp>/',
    'tree and applies every raw *.json file under menu-content/raw sequentially.',
    'With --raw, applies only the specified chunk file.',
  ].join('\n'))
}

async function writeJson(filePath: string, payload: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

async function readJson<T>(filePath: string): Promise<T | null> {
  try {
    const text = await readFile(filePath, 'utf-8')
    return JSON.parse(text) as T
  } catch {
    return null
  }
}

function getRawDir(rawPath: string) {
  return path.dirname(rawPath)
}

function getStoreRootFromRawPath(rawPath: string) {
  return path.dirname(path.dirname(getRawDir(rawPath)))
}

async function getLatestRunRoot() {
  const outputRoot = getOutputRoot()
  const entries = await readdir(outputRoot, { withFileTypes: true }).catch(() => [])
  const timestamps = entries
    .filter((entry) => entry.isDirectory() && /^\d{8}_\d{6}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
  const latest = timestamps[timestamps.length - 1]
  return latest ? path.join(outputRoot, latest) : outputRoot
}

async function listRawJsonFiles(runTimestampRoot: string) {
  const storeEntries = await readdir(runTimestampRoot, { withFileTypes: true }).catch(() => [])
  const rawFiles: string[] = []

  for (const storeEntry of storeEntries) {
    if (!storeEntry.isDirectory()) continue
    const rawDir = path.join(runTimestampRoot, storeEntry.name, 'menu-content', 'raw')
    const rawEntries = await readdir(rawDir, { withFileTypes: true }).catch(() => [])
    for (const rawEntry of rawEntries) {
      if (!rawEntry.isFile() || !rawEntry.name.endsWith('.json')) continue
      rawFiles.push(path.join(rawDir, rawEntry.name))
    }
  }

  return rawFiles.sort()
}

function buildMenuOutputFromTuple(
  tuple: CompactMenuRow,
  source: MenuOutputItem | undefined,
  slugByIndex: Map<number, string>,
  allowedSlugs: Set<string>,
): {
  menu: MenuOutputItem
  menuCategory: MenuContentMenuCategoryItem
} {
  const type =
    tuple[2] === 'food' ||
    tuple[2] === 'party' ||
    tuple[2] === 'drink' ||
    tuple[2] === 'info'
      ? tuple[2]
      : source?.type ?? 'food'
  const priceAmount = asNumber(tuple[3])
  const currency = asText(tuple[4]) || source?.currency || 'JPY'
  const categories = normalizeCategorySelection({
    allowedSlugs,
    maxCount: 3,
    slugByIndex,
    value: tuple[11],
  })

  return {
    menu: {
      currency,
      description: {
        en: asText(tuple[9]),
        ja: asText(tuple[8]),
        ko: asText(tuple[10]),
        source_ja: source?.description?.source_ja ?? '',
      },
      description_has_price: source?.description_has_price ?? false,
      group_key: source?.group_key ?? null,
      is_signature: source?.is_signature ?? false,
      key: tuple[1],
      order: source?.order ?? 0,
      price_amount: priceAmount,
      price_amount_from_text: priceAmount,
      price_in_description: source?.price_in_description ?? false,
      price_in_title: source?.price_in_title ?? false,
      price_note: source?.price_note ?? null,
      price_text: source?.price_text ?? null,
      thumbnail_url: source?.thumbnail_url ?? null,
      title: {
        en: asText(tuple[6]),
        ja: asText(tuple[5]),
        ko: asText(tuple[7]),
        source_ja: source?.title?.source_ja ?? '',
      },
      title_has_price: source?.title_has_price ?? false,
      type,
    },
    menuCategory: {
      categories,
      menu_key: tuple[1],
      menu_kind: type === 'food' || type === 'drink' ? type : 'unknown',
    },
  }
}

function buildGroupOutputFromTuple(
  tuple: CompactMenuGroupRow,
  source: MenuGroupOutputItem | undefined,
): MenuGroupOutputItem {
  return {
    description: {
      en: asText(tuple[7]),
      ja: asText(tuple[6]),
      ko: asText(tuple[8]),
      source_ja: source?.description?.source_ja ?? '',
    },
    key: tuple[1],
    name: {
      en: asText(tuple[4]),
      ja: asText(tuple[3]),
      ko: asText(tuple[5]),
      source_ja: source?.name?.source_ja ?? '',
    },
    order: source?.order ?? null,
    slug: asText(tuple[2]) || source?.slug || null,
  }
}

async function run() {
  const args = parseArgs(process.argv.slice(2))
  const latestRunRoot = await getLatestRunRoot()
  const rawPaths = args.rawPath ? [args.rawPath] : await listRawJsonFiles(latestRunRoot)

  if (rawPaths.length === 0) {
    throw new Error('No raw *.json files found to repair')
  }

  const foodIndex = buildCompactCategoryIndex(toCategoryCandidates(food_category.food))
  const drinkIndex = buildCompactCategoryIndex(toCategoryCandidates(drink_category.drink))
  const allowedSlugs = new Set([
    ...food_category.food.map((category) => category.slug),
    ...drink_category.drink.map((category) => category.slug),
  ])

  const summaries: Array<{
    rawPath: string
    repairedGroups: number
    repairedMenuCategories: number
    repairedMenus: number
    store: string
    storeRoot: string
  }> = []

  for (const rawPath of rawPaths) {
    const storeRoot = getStoreRootFromRawPath(rawPath)
    const storeDirName = path.basename(storeRoot)
    const runRoot = path.dirname(storeRoot)
    const menusPath = path.join(storeRoot, 'menus.ai.json')
    const menuCategoriesPath = path.join(storeRoot, 'menu_categories.ai.json')
    const menuGroupsPath = path.join(storeRoot, 'menu_groups.ai.json')
    const menusMetaPath = path.join(storeRoot, 'menus.meta.json')
    const failuresPath = path.join(storeRoot, 'menu-content', 'menu-content.failures.json')

    const [rawText, menusJson, menuCategoriesJson, menuGroupsJson, metaJson, failuresJson] =
      await Promise.all([
        readFile(rawPath, 'utf-8'),
        readJson<MenusOutput>(menusPath),
        readJson<{ menu_categories?: MenuContentMenuCategoryItem[] }>(menuCategoriesPath),
        readJson<MenuGroupsOutput>(menuGroupsPath),
        readJson<Record<string, unknown>>(menusMetaPath),
        readJson<Record<string, unknown>>(failuresPath),
      ])

    const parsed = JSON.parse(rawText) as RawPayload
    const tuples = Array.isArray(parsed.items) ? parsed.items : []

    const menuUpdates = new Map<string, MenuOutputItem>()
    const menuCategoryUpdates = new Map<string, MenuContentMenuCategoryItem>()
    const groupUpdates = new Map<string, MenuGroupOutputItem>()

    const currentMenus = menusJson?.menus ?? []
    const currentMenusByKey = new Map(currentMenus.map((menu) => [menu.key, menu]))
    const currentGroups = menuGroupsJson?.menu_groups ?? []
    const currentGroupsByKey = new Map(currentGroups.map((group) => [group.key, group]))

    for (const tuple of tuples) {
      if (!Array.isArray(tuple)) continue

      if (tuple[0] === 'm') {
        const source = currentMenusByKey.get(tuple[1])
        const { menu, menuCategory } = buildMenuOutputFromTuple(
          tuple,
          source,
          tuple[2] === 'drink' ? drinkIndex.slugByIndex : foodIndex.slugByIndex,
          allowedSlugs,
        )
        menuUpdates.set(menu.key, menu)
        menuCategoryUpdates.set(menuCategory.menu_key, menuCategory)
        continue
      }

      if (tuple[0] === 'g') {
        const source = currentGroupsByKey.get(tuple[1])
        groupUpdates.set(tuple[1], buildGroupOutputFromTuple(tuple, source))
      }
    }

    const repairedMenus = currentMenus.map((menu) => menuUpdates.get(menu.key) ?? menu)
    const repairedMenuCategories = (menuCategoriesJson?.menu_categories ?? []).map(
      (item) => menuCategoryUpdates.get(item.menu_key) ?? item,
    )
    const repairedGroups = currentGroups.map(
      (group) => groupUpdates.get(group.key) ?? group,
    )

    const repairedMeta = {
      ...(metaJson ?? {}),
      raw_response: null,
      raw_responses: null,
      valid_json: true,
    }

    const repairedFailures = {
      ...(failuresJson ?? {}),
      failures: [],
      raw_responses: [],
    }

    if (!args.dryRun) {
      await Promise.all([
        writeJson(menusPath, {
          ...(menusJson ?? {}),
          menus: repairedMenus,
        }),
        writeJson(menuCategoriesPath, {
          ...(menuCategoriesJson ?? {}),
          menu_categories: repairedMenuCategories,
        }),
        writeJson(menuGroupsPath, {
          ...(menuGroupsJson ?? {}),
          menu_groups: repairedGroups,
        }),
        writeJson(menusMetaPath, repairedMeta),
        writeJson(failuresPath, repairedFailures),
      ])
    }

    summaries.push({
      rawPath,
      repairedGroups: groupUpdates.size,
      repairedMenuCategories: menuCategoryUpdates.size,
      repairedMenus: menuUpdates.size,
      store: storeDirName,
      storeRoot,
    })

    console.log('[repair:menu-content] applied', {
      dryRun: args.dryRun,
      rawPath,
      repaired_groups: groupUpdates.size,
      repaired_menu_categories: menuCategoryUpdates.size,
      repaired_menus: menuUpdates.size,
      runRoot,
      store: storeDirName,
      storeRoot,
    })
  }

  console.log('[repair:menu-content] completed', {
    dryRun: args.dryRun,
    files: summaries.length,
    latestRunRoot: args.rawPath ? null : latestRunRoot,
  })
}

run().catch((error) => {
  console.error('[repair:menu-content] failed', {
    error: error instanceof Error ? error.message : String(error),
  })
  process.exitCode = 1
})

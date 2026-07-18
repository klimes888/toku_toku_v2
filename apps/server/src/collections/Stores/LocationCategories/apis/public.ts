import type { Endpoint } from 'payload'

type LocationCategoryDoc = {
  id: number | string
  descript?: unknown
  full_path?: string | null
  icon?: string | null
  is_active?: boolean | null
  kind?:
    | 'root'
    | 'country'
    | 'prefecture'
    | 'city'
    | 'ward'
    | 'district'
    | 'chome'
    | 'area'
    | null
  level?: number | null
  order?: number | null
  parent?: number | string | { id?: number | string | null } | null
  slug: string
  title: unknown
}

type PublicLocationCategoryNode = {
  children: PublicLocationCategoryNode[]
  description: string | null
  fullPath: string | null
  icon: string | null
  id: number | string
  isActive: boolean
  key: string
  label: string
  level: number
  kind: NonNullable<LocationCategoryDoc['kind']>
  order: number
}

const VISIBLE_LOCATION_KINDS = new Set<
  NonNullable<LocationCategoryDoc['kind']>
>(['prefecture', 'city', 'ward'])

function readLocalizedText(value: unknown): string | null {
  if (typeof value === 'string') {
    const text = value.trim()
    return text || null
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }

  const record = value as Record<string, unknown>
  for (const locale of ['ko', 'ja', 'en']) {
    const candidate = record[locale]
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim()
    }
  }

  return null
}

function readParentId(value: LocationCategoryDoc['parent']): string | null {
  if (typeof value === 'number' || typeof value === 'string') {
    return String(value)
  }

  if (value && typeof value === 'object' && 'id' in value) {
    const id = value.id
    if (typeof id === 'number' || typeof id === 'string') {
      return String(id)
    }
  }

  return null
}

function sortNodes(
  left: PublicLocationCategoryNode,
  right: PublicLocationCategoryNode,
): number {
  if (left.order !== right.order) return left.order - right.order
  return left.label.localeCompare(right.label, 'ko')
}

function formatLocationLabel(args: {
  kind: NonNullable<LocationCategoryDoc['kind']>
  label: string
}): string {
  const text = args.label.trim()
  if (!text) return text

  const suffixByKind: Partial<Record<NonNullable<LocationCategoryDoc['kind']>, string>> = {
    prefecture: '현',
    city: '시',
    ward: '구',
    district: '동',
    chome: '초메',
  }

  const suffix = suffixByKind[args.kind]
  if (!suffix) return text
  if (text.endsWith(suffix)) return text

  return `${text}${suffix}`
}

function isVisibleLocationKind(
  kind: NonNullable<LocationCategoryDoc['kind']>,
): boolean {
  return VISIBLE_LOCATION_KINDS.has(kind)
}

function pruneInactiveNodes(
  nodes: PublicLocationCategoryNode[],
): PublicLocationCategoryNode[] {
  return nodes
    .filter((node) => node.isActive)
    .map((node) => ({
      ...node,
      children: pruneInactiveNodes(node.children),
    }))
}

function pruneHiddenNodes(
  nodes: PublicLocationCategoryNode[],
): PublicLocationCategoryNode[] {
  return nodes.flatMap((node) => {
    const children = pruneHiddenNodes(node.children)
    if (isVisibleLocationKind(node.kind)) {
      return [{ ...node, children }]
    }

    return children
  })
}

function collapseCountryLevel(
  nodes: PublicLocationCategoryNode[],
): PublicLocationCategoryNode[] {
  let currentNodes = nodes

  while (currentNodes.length === 1) {
    const [root] = currentNodes
    if (!root) return currentNodes

    const normalizedPath = (root.fullPath ?? root.key).replace(/^\/+|\/+$/g, '')
    const shouldCollapse =
      normalizedPath === 'location' ||
      normalizedPath === 'location/japan' ||
      normalizedPath === 'japan'

    if (!shouldCollapse || root.children.length === 0) {
      return currentNodes
    }

    currentNodes = root.children
  }

  return currentNodes
}

export const publicLocationCategoryTreeEndpoint: Omit<Endpoint, 'root'> = {
  path: '/public/tree',
  method: 'get',
  handler: async (req) => {
    const result = await req.payload.find({
      collection: 'location-categories',
      depth: 0,
      limit: 500,
      overrideAccess: true,
      pagination: false,
      req,
      sort: 'order',
    })

    const docs = (Array.isArray(result.docs) ? result.docs : []) as LocationCategoryDoc[]
    const nodeById = new Map<string, PublicLocationCategoryNode>()
    const parentById = new Map<string, string | null>()

    for (const doc of docs) {
      const id = String(doc.id)
      nodeById.set(id, {
        children: [],
        description: readLocalizedText(doc.descript),
        fullPath: doc.full_path ?? null,
        icon: doc.icon ?? null,
        id: doc.id,
        isActive: doc.is_active === true,
        key: doc.slug,
        label: formatLocationLabel({
          kind: doc.kind ?? 'area',
          label: readLocalizedText(doc.title) ?? doc.slug,
        }),
        level: doc.level ?? 0,
        kind: doc.kind ?? 'area',
        order: doc.order ?? 0,
      })
      parentById.set(id, readParentId(doc.parent))
    }

    const roots: PublicLocationCategoryNode[] = []

    for (const [id, node] of nodeById.entries()) {
      const parentId = parentById.get(id)
      const parent = parentId ? nodeById.get(parentId) : null

      if (parent) parent.children.push(node)
      else roots.push(node)
    }

    const sortTree = (nodes: PublicLocationCategoryNode[]) => {
      nodes.sort(sortNodes)
      for (const node of nodes) {
        if (node.children.length > 0) {
          sortTree(node.children)
        }
      }
    }

    sortTree(roots)

    const activeRoots = pruneInactiveNodes(roots)
    const normalizedRoots = collapseCountryLevel(activeRoots)
    const visibleRoots = pruneHiddenNodes(normalizedRoots)

    return Response.json({ docs: visibleRoots }, { status: 200 })
  },
}

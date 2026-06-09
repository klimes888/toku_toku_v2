import type { AppLocale } from '@/i18n/locales'
import type {
  StoreMenuGroupModel,
  StoreMenuItemModel,
} from '@/components/organisms/store-detail-menu/types'
import type { Category, Image, Menu, MenuGroup, Store } from '@/types/api'

type RawLocalizedText = Record<string, unknown>

type LocalizedText = { ko: string; ja: string; en: string }

export type StoreDetailMenuGroupModel = StoreMenuGroupModel & {
  menus: StoreMenuItemModel[]
}

export type StoreDetailMenuData = {
  allMenus: StoreMenuItemModel[]
  groups: StoreDetailMenuGroupModel[]
  standaloneMenus: StoreMenuItemModel[]
}

export type StoreDetailMenuSource = Pick<Store, 'menus' | 'menu-groups'>

type RelationLike<T> =
  | Array<number | T>
  | { docs?: Array<number | T> }
  | null
  | undefined

function isRecord(value: unknown): value is RawLocalizedText {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value)
  return ''
}

function maybeLocalizedText(value: unknown, fallback = ''): LocalizedText {
  const fallbackText = fallback.trim()
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    const text = cleanText(value) || fallbackText
    return { ko: text, ja: text, en: text }
  }

  if (isRecord(value)) {
    const ko = cleanText(value.ko) || fallbackText
    const ja = cleanText(value.ja) || ko || fallbackText
    const en = cleanText(value.en) || ko || ja || fallbackText
    const base = ko || ja || en || fallbackText
    return {
      ko: ko || base,
      ja: ja || base,
      en: en || base,
    }
  }

  return { ko: fallbackText, ja: fallbackText, en: fallbackText }
}

function relationDocs<T>(relation?: RelationLike<T>): T[] {
  if (!relation) return []
  const items = Array.isArray(relation) ? relation : (relation.docs ?? [])
  return items.filter((doc): doc is T => isRecord(doc))
}

function normalizeImageUrl(src?: string | null) {
  if (!src) return ''
  if (/^(https?:|data:|blob:)/.test(src)) return src
  if (src.startsWith('//')) return `https:${src}`

  const base = process.env.NEXT_PUBLIC_SERVER_URL?.replace(/\/$/, '')
  if (base && src.startsWith('/')) return `${base}${src}`
  if (base) return `${base}/${src.replace(/^\/+/, '')}`
  return src
}

function imageSrc(image?: Image | null) {
  if (!image) return ''
  return normalizeImageUrl(
    image.url ||
      image.thumbnailURL ||
      image.sizes?.xlarge?.url ||
      image.sizes?.large?.url ||
      image.sizes?.small?.url ||
      image.sizes?.thumbnail?.url ||
      '',
  )
}

function imageAlt(image: Image | null | undefined, fallback: string) {
  const caption = maybeLocalizedText(image?.caption, fallback)
  return caption.ko || fallback
}

function formatCategoryTitle(category: Category | number, locale: AppLocale) {
  if (typeof category === 'number') return ''
  return (
    cleanText(category.title ?? category.slug) ||
    maybeLocalizedText(category.title, '')[locale] ||
    cleanText(category.slug)
  )
}

function resolveGroupId(
  group: Menu['group'],
  groupIdMap: Map<number, string>,
): string | null {
  if (!group) return null
  if (typeof group === 'object') {
    const id = group.id
    if (typeof id === 'number') return groupIdMap.get(id) ?? String(id)
    return null
  }
  if (typeof group === 'number') return groupIdMap.get(group) ?? String(group)
  return null
}

function mapMenuItem(
  menu: Menu,
  locale: AppLocale,
  groupId: string | null,
): StoreMenuItemModel {
  const isInfo = menu.type === 'info'
  const thumbnails = isInfo ? [] : relationDocs<Image>(menu.thumbnail)
  const thumbnail = thumbnails[0] ?? null
  const images = thumbnails
    .map((image) => {
      const src = imageSrc(image)
      if (!src) return null
      return {
        src,
        alt: imageAlt(image, menu.present_title || 'menu'),
      }
    })
    .filter(Boolean) as Array<{ src: string; alt?: string }>

  const categories = (menu.categories ?? [])
    .map((category) =>
      typeof category === 'number'
        ? ''
        : cleanText((category as { slug?: unknown }).slug) ||
          formatCategoryTitle(category, locale),
    )
    .filter(Boolean)
  console.log('menu.title', menu.title)
  return {
    id: String(menu.id),
    order: menu.order ?? 0,
    group: groupId ?? 'standalone',
    type: menu.type,
    is_signature: Boolean(menu.is_signature),
    is_popular: Boolean(menu.is_popular),
    categories,
    thumbnail: thumbnail
      ? {
          src: imageSrc(thumbnail),
          alt: imageAlt(thumbnail, menu.present_title || 'menu'),
        }
      : null,
    images: images.length ? images : null,
    title: maybeLocalizedText(menu.title, menu.present_title),
    description: menu.description
      ? maybeLocalizedText(menu.description)
      : undefined,
    price_text: isInfo ? null : menu.price_text || null,
    price_amount: isInfo ? null : (menu.price_amount ?? null),
    currency: isInfo
      ? null
      : menu.currency === 'JPY' ||
          menu.currency === 'KRW' ||
          menu.currency === 'USD'
        ? menu.currency
        : null,
    price_note: isInfo ? null : menu.price_note || null,
  }
}

export function buildStoreDetailMenuData(
  source: StoreDetailMenuSource,
  locale: AppLocale,
): StoreDetailMenuData {
  const groups: StoreDetailMenuGroupModel[] = relationDocs<MenuGroup>(
    source['menu-groups'],
  )
    .slice()
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((group) => ({
      id: String(group.id),
      order: group.order ?? 0,
      title: maybeLocalizedText(group.name, group.present_title),
      description: group.description
        ? maybeLocalizedText(group.description)
        : undefined,
      menus: [],
    }))

  const groupIdMap = new Map<number, string>(
    relationDocs<MenuGroup>(source['menu-groups']).map((group) => [
      group.id,
      String(group.id),
    ]),
  )
  const groupMap = new Map<string, StoreDetailMenuGroupModel>(
    groups.map((group) => [group.id, group]),
  )

  const standaloneMenus: StoreMenuItemModel[] = []
  const allMenus: StoreMenuItemModel[] = relationDocs<Menu>(source.menus)
    .slice()
    .sort((a, b) => {
      const typeA = a.type === 'info' ? -1 : 0
      const typeB = b.type === 'info' ? -1 : 0
      if (typeA !== typeB) return typeA - typeB
      return (a.order ?? 0) - (b.order ?? 0)
    })
    .map((menu) => {
      const groupId = resolveGroupId(menu.group, groupIdMap)
      const item = mapMenuItem(menu, locale, groupId)

      if (groupId && groupMap.has(groupId)) {
        groupMap.get(groupId)?.menus.push(item)
      } else {
        standaloneMenus.push(item)
      }

      return item
    })

  for (const group of groups) {
    group.menus.sort((a, b) => {
      const typeA = a.type === 'info' ? -1 : 0
      const typeB = b.type === 'info' ? -1 : 0
      if (typeA !== typeB) return typeA - typeB
      return a.order - b.order
    })
  }

  standaloneMenus.sort((a, b) => {
    const typeA = a.type === 'info' ? -1 : 0
    const typeB = b.type === 'info' ? -1 : 0
    if (typeA !== typeB) return typeA - typeB
    return a.order - b.order
  })

  return {
    allMenus,
    groups,
    standaloneMenus,
  }
}

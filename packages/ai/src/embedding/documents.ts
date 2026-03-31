import { createHash } from 'node:crypto'

import type { MenuDTO, ReviewDTO, StoreDTO, UserPreferenceProfile } from '@repo/types'

export interface StoreEmbeddingDocument {
  contentHash: string
  source: 'store'
  storeId: string
  tenantId: string
  text: string
}

export interface MenuEmbeddingDocument {
  contentHash: string
  menuId: string
  source: 'menu'
  storeId: string
  tenantId: string
  text: string
}

export interface UserEmbeddingDocument {
  contentHash: string
  source: 'user'
  tenantId: string
  text: string
  userId: string
}

export interface StoreDocumentInput {
  reviews: ReviewDTO[]
  store: StoreDTO
}

export interface MenuDocumentInput {
  menu: MenuDTO
  store?: StoreDTO
}

export interface UserDocumentInput {
  profile: UserPreferenceProfile
  stores?: StoreDTO[]
}

function normalizePart(value: string | undefined): string | null {
  const normalized = value?.trim()
  return normalized ? normalized : null
}

function buildHash(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function buildStoreEmbeddingDocument(input: StoreDocumentInput): StoreEmbeddingDocument {
  const reviewText = input.reviews
    .sort((left, right) => right.rating - left.rating)
    .map((review) => normalizePart(review.body))
    .filter((value): value is string => value !== null)
    .slice(0, 5)
    .join('\n')

  const parts = [
    normalizePart(input.store.name),
    normalizePart(input.store.category),
    normalizePart(input.store.address),
    reviewText ? `reviews:\n${reviewText}` : null,
  ].filter((value): value is string => value !== null)

  const text = parts.join('\n\n')

  return {
    source: 'store',
    storeId: input.store.id,
    tenantId: input.store.tenant_id,
    text,
    contentHash: buildHash(text),
  }
}

export function buildMenuEmbeddingDocument(input: MenuDocumentInput): MenuEmbeddingDocument {
  const parts = [
    normalizePart(input.menu.title),
    normalizePart(input.menu.description),
    normalizePart(input.store?.name),
    normalizePart(input.store?.category),
    `price:${input.menu.price} ${input.menu.currency}`,
  ].filter((value): value is string => value !== null)

  const text = parts.join('\n\n')

  return {
    source: 'menu',
    menuId: input.menu.id,
    storeId: input.menu.storeId,
    tenantId: input.menu.tenant_id,
    text,
    contentHash: buildHash(text),
  }
}

export function buildUserEmbeddingDocument(input: UserDocumentInput): UserEmbeddingDocument {
  const storeSummary = (input.stores ?? [])
    .map((store) => [normalizePart(store.name), normalizePart(store.category)].filter(Boolean).join(' / '))
    .filter((value) => value.length > 0)
    .join('\n')

  const parts = [
    input.profile.locale ? `locale:${input.profile.locale}` : null,
    input.profile.favoriteCategories?.length
      ? `favorite_categories:${input.profile.favoriteCategories.join(', ')}`
      : null,
    input.profile.favoriteKeywords?.length
      ? `favorite_keywords:${input.profile.favoriteKeywords.join(', ')}`
      : null,
    input.profile.recentReviewTexts?.length
      ? `recent_reviews:\n${input.profile.recentReviewTexts.join('\n')}`
      : null,
    storeSummary ? `favorite_stores:\n${storeSummary}` : null,
  ].filter((value): value is string => value !== null)

  const text = parts.join('\n\n')

  return {
    source: 'user',
    userId: input.profile.id,
    tenantId: input.profile.tenant_id,
    text,
    contentHash: buildHash(text),
  }
}

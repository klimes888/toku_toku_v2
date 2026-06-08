'use client'

export type LocalizedText = { ko: string; ja: string; en: string }

export type StoreMenuGroupModel = {
  id: string
  order: number
  title: LocalizedText
  description?: LocalizedText
}

export type StoreMenuItemModel = {
  id: string
  order: number
  group: string // group id
  type: 'food' | 'drink' | 'party' | 'info'
  is_signature?: boolean
  is_popular?: boolean
  categories: string[]
  thumbnail?: { src: string; alt?: string } | null
  images?: Array<{ src: string; alt?: string }> | null
  title: LocalizedText
  description?: LocalizedText
  price_text?: string | null
  price_amount?: number | null
  currency?: 'JPY' | 'KRW' | 'USD' | null
  price_note?: string | null
}

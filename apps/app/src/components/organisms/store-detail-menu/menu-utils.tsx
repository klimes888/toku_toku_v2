'use client'

import * as React from 'react'
import { ChefHat, GlassWater, Info, Tags } from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import type { LocalizedText, StoreMenuItemModel } from './types'

export function t(locale: AppLocale, value: LocalizedText | undefined) {
  if (!value) return ''
  return value[locale] || value.ko || value.ja || value.en
}

function formatCurrency(currency: StoreMenuItemModel['currency']) {
  switch (currency) {
    case 'JPY':
      return '¥'
    case 'KRW':
      return '₩'
    case 'USD':
      return '$'
    default:
      return ''
  }
}

export function formatPrice(item: StoreMenuItemModel) {
  if (item.type === 'info') return null
  if (item.price_text && item.price_text.trim().length > 0)
    return item.price_text
  if (typeof item.price_amount === 'number') {
    const symbol = formatCurrency(item.currency)
    return symbol
      ? `${symbol}${item.price_amount.toLocaleString()}`
      : `${item.price_amount.toLocaleString()}`
  }
  return null
}

export function typeLabel(type: StoreMenuItemModel['type']) {
  switch (type) {
    case 'food':
      return '음식'
    case 'drink':
      return '술'
    case 'party':
      return '코스'
    case 'info':
      return '안내'
  }
}

export function getMenuImages(item: StoreMenuItemModel) {
  if (item.images && item.images.length > 0) return item.images
  if (item.thumbnail?.src)
    return [{ src: item.thumbnail.src, alt: item.thumbnail.alt }]
  return []
}

export function typeIcon(type: StoreMenuItemModel['type']) {
  switch (type) {
    case 'food':
      return <ChefHat className="h-4 w-4" />
    case 'drink':
      return <GlassWater className="h-4 w-4" />
    case 'party':
      return <Tags className="h-4 w-4" />
    case 'info':
      return <Info className="h-4 w-4" />
  }
}

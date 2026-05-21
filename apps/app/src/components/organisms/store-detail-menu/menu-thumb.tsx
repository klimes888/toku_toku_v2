'use client'

import * as React from 'react'
import { Image as ImageIcon } from 'lucide-react'

import type { StoreMenuItemModel } from './types'

export function MenuThumb({
  thumbnail,
  title,
}: {
  thumbnail?: StoreMenuItemModel['thumbnail']
  title: string
}) {
  if (thumbnail?.src) {
    return (
      <div className="relative h-full w-full overflow-hidden">
        <img
          src={thumbnail.src}
          alt={thumbnail.alt || title}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    )
  }

  return (
    <div className="grid h-full w-full place-items-center text-muted-foreground">
      <ImageIcon className="h-7 w-7" />
    </div>
  )
}


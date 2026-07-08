'use client'

import * as React from 'react'

type UseInfiniteScrollArgs = {
  enabled?: boolean
  hasMore?: boolean
  loading?: boolean
  onLoadMore: () => void | Promise<void>
  root?: Element | Document | null
  rootMargin?: string
  threshold?: number
}

export function useInfiniteScroll({
  enabled = true,
  hasMore = true,
  loading = false,
  onLoadMore,
  root = null,
  rootMargin = '320px 0px',
  threshold = 0.01,
}: UseInfiniteScrollArgs) {
  const targetRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (!enabled) return

    const node = targetRef.current
    if (!node) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry?.isIntersecting) return
        if (loading || !hasMore) return
        onLoadMore()
      },
      {
        root,
        rootMargin,
        threshold,
      },
    )

    observer.observe(node)

    return () => {
      observer.disconnect()
    }
  }, [enabled, hasMore, loading, onLoadMore, root, rootMargin, threshold])

  return targetRef
}

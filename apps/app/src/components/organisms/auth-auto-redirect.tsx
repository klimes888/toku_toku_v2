'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

type AuthAutoRedirectProps = {
  delayMs?: number
  href: string
}

export function AuthAutoRedirect({ delayMs = 3000, href }: AuthAutoRedirectProps) {
  const router = useRouter()

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      router.replace(href)
    }, delayMs)

    return () => window.clearTimeout(timer)
  }, [delayMs, href, router])

  return null
}

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

type SignupVerifyResultClientProps = {
  delayMs?: number
}

export function SignupVerifyResultClient({
  delayMs = 3000,
}: SignupVerifyResultClientProps) {
  const router = useRouter()

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      router.replace('/login')
    }, delayMs)

    return () => window.clearTimeout(timer)
  }, [delayMs, router])

  return null
}

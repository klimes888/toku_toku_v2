'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useSearchParams } from 'next/navigation'

import { LoginForm, type LoginPayload } from '@/components/organisms/login-form'
import { useAuthContext } from '@/context/AuthContext'

export function LoginClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login } = useAuthContext()
  const googleLoginError = searchParams.get('google')

  React.useEffect(() => {
    if (!googleLoginError) return
    router.replace('/login')
  }, [googleLoginError, router])

  return (
    <LoginForm
      googleLoginError={googleLoginError}
      onSubmitPayload={async (payload: LoginPayload) => {
        const result = await login(payload)
        if (!result.ok) return result
        router.replace('/')
        return result
      }}
    />
  )
}

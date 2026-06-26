'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

import { LoginForm, type LoginPayload } from '@/components/organisms/login-form'
import { useAuthContext } from '@/context/AuthContext'

export function LoginClient() {
  const router = useRouter()
  const { login } = useAuthContext()

  return (
    <LoginForm
      onSubmitPayload={async (payload: LoginPayload) => {
        const result = await login(payload)
        if (!result.ok) return result
        router.replace('/')
        return result
      }}
    />
  )
}

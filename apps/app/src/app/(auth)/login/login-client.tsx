'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

import { LoginForm, type LoginPayload } from '@/components/organisms/login-form'
import { loginAction } from '@/actions/auth.actions'

export function LoginClient() {
  const router = useRouter()

  return (
    <LoginForm
      onSubmitPayload={async (payload: LoginPayload) => {
        const result = await loginAction(payload)
        if (!result.ok) throw new Error(result.error)
        router.replace('/')
      }}
    />
  )
}


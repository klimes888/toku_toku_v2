'use client'

import { useTranslations } from 'next-intl'

import { AuthShell } from '@/components/organisms/auth-shell'
import { LoginForm } from '@/components/organisms/login-form'

export default function LoginPage() {
  const t = useTranslations('auth.login')
  return (
    <AuthShell
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle')}
      help={t('help')}
    >
      <LoginForm />
    </AuthShell>
  )
}

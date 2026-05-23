import { getTranslations } from 'next-intl/server'

import { AuthShell } from '@/components/organisms/auth-shell'
import { LoginClient } from './login-client'

export default async function LoginPage() {
  const t = await getTranslations('auth.login')
  return (
    <AuthShell
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle')}
      help={t('help')}
    >
      <LoginClient />
    </AuthShell>
  )
}

'use client'

import { useTranslations } from 'next-intl'

import { LoginForm } from '@/components/organisms/login-form'

export default function LoginPage() {
  const t = useTranslations('auth.login')
  return (
    <section className="w-full max-w-xl">
      <div className="rounded-[2rem] border border-border bg-card p-8 shadow-[0_28px_120px_rgba(0,0,0,0.45)] backdrop-blur-xl">
        <div className="grid gap-3">
          <p className="text-sm font-semibold tracking-[0.28em] text-secondary uppercase">
            {t('brand')}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {t('title')}
          </h1>
          <p className="text-sm leading-7 text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>

        <div className="mt-8">
          <LoginForm />
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        {t('help')}
      </p>
    </section>
  )
}

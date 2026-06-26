'use client'

import * as React from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { CircleAlert, LockKeyhole, LogIn, Mail, Sparkles } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'
import { FormField } from '@/components/molecules/form-field'
import { getLocalizedErrorMessage } from '@/lib/error-message'
import type { AuthActionResult } from '@/actions/auth.actions'

export type LoginFormValues = {
  email: string
  password: string
  remember: boolean
}

export type LoginPayload = {
  email: string
  password: string
  remember: boolean
}

export type LoginFormProps = {
  onSubmitPayload?: (
    payload: LoginPayload,
  ) => Promise<AuthActionResult> | AuthActionResult | void
  googleLoginHref?: string
  googleLoginError?: string | null
}

function normalize(values: LoginFormValues): LoginPayload {
  return {
    email: values.email.trim().toLowerCase(),
    password: values.password,
    remember: Boolean(values.remember),
  }
}

export function LoginForm({
  onSubmitPayload,
  googleLoginHref,
  googleLoginError,
}: LoginFormProps) {
  const t = useTranslations('auth.login')
  const tErrors = useTranslations()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '', remember: true },
    mode: 'onSubmit',
  })

  const [submitMessage, setSubmitMessage] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!googleLoginError) return
    toast.error(t('googleLoginFailed'))
  }, [googleLoginError, t])

  const onSubmit = handleSubmit(async (values) => {
    setSubmitMessage(null)
    const payload = normalize(values)

    try {
      if (onSubmitPayload) {
        const result = await onSubmitPayload(payload)
        if (result && typeof result === 'object' && 'ok' in result && !result.ok) {
          const localizedMessage =
            getLocalizedErrorMessage(tErrors, result.code, result.error) ??
            result.error
          throw new Error(localizedMessage)
        }
        return
      }

      // 백엔드 연결 전까지는 형태 검증만 수행한다.
      await new Promise((resolve) => setTimeout(resolve, 450))
      setSubmitMessage(t('demoMode', { email: payload.email }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('genericError'))
    }
  })

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <div className="grid gap-4">
        <FormField
          label={t('emailLabel')}
          htmlFor="login-email"
          error={errors.email?.message}
          hint={t('emailHint')}
        >
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              id="login-email"
              autoComplete="email"
              inputMode="email"
              placeholder={t('emailPlaceholder')}
              invalid={Boolean(errors.email)}
              className="pl-11"
              {...register('email', {
                required: t('emailRequired'),
                validate: (value) => value.includes('@') || t('emailInvalid'),
              })}
            />
          </div>
        </FormField>

        <FormField
          label={t('passwordLabel')}
          htmlFor="login-password"
          error={errors.password?.message}
          rightSlot={
            <Link
              href="/forgot-password"
              className="underline underline-offset-4"
            >
              {t('forgotPassword')}
            </Link>
          }
        >
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder={t('passwordPlaceholder')}
              invalid={Boolean(errors.password)}
              className="pl-11"
              {...register('password', {
                required: t('passwordRequired'),
                minLength: { value: 8, message: t('passwordMin') },
              })}
            />
          </div>
        </FormField>

        <label className="flex items-center gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input bg-background text-primary accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            {...register('remember')}
          />
          {t('remember')}
        </label>
      </div>

      {errors.root?.message ? (
        <div className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {errors.root.message}
        </div>
      ) : submitMessage ? (
        <div className="flex items-start gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {submitMessage}
        </div>
      ) : null}

      <div className="grid gap-3">
        <Button type="submit" disabled={isSubmitting}>
          <LogIn className="h-4 w-4" />
          {isSubmitting ? t('submitting') : t('submit')}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            window.location.href =
              googleLoginHref ??
              (() => {
                const base =
                  process.env.NEXT_PUBLIC_SERVER_URL?.trim().replace(/\/$/, '')
                return `${base ?? ''}/api/users/google/start?returnTo=/`
              })()
          }}
        >
          {t('continueWithGoogle')}
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        {t('newHere')}{' '}
        <Link
          href="/signup"
          className="font-semibold text-foreground underline underline-offset-4"
        >
          {t('signup')}
        </Link>
      </p>
    </form>
  )
}

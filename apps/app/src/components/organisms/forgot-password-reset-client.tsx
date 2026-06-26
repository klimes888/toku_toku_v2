'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { AuthStatusCard } from '@/components/organisms/auth-status-card'
import { TextInput } from '@/components/atoms/text-input'
import { Button } from '@/components/atoms/button'
import { FormField } from '@/components/molecules/form-field'
import {
  resetForgotPasswordAction,
  verifyForgotPasswordTokenAction,
} from '@/actions/forgot-password.actions'
import { getLocalizedErrorMessage } from '@/lib/error-message'

type ForgotPasswordResetClientProps = {
  token: string
}

type ResetFormValues = {
  password: string
  passwordConfirm: string
}

export function ForgotPasswordResetClient({
  token,
}: ForgotPasswordResetClientProps) {
  const t = useTranslations('auth.forgotPasswordReset')
  const tErrors = useTranslations()
  const router = useRouter()
  const [stage, setStage] = React.useState<'loading' | 'ready' | 'fail'>('loading')
  const [email, setEmail] = React.useState<string>('')
  const [message, setMessage] = React.useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    watch,
  } = useForm<ResetFormValues>({
    defaultValues: { password: '', passwordConfirm: '' },
    mode: 'onSubmit',
  })

  React.useEffect(() => {
    let active = true
    let timer: number | undefined
    const run = async () => {
      const result = await verifyForgotPasswordTokenAction(token)
      if (!active) return
      if (!result.ok) {
        setStage('fail')
        setMessage(
          getLocalizedErrorMessage(tErrors, result.code, result.message) ??
            result.message,
        )
        timer = window.setTimeout(() => {
          router.replace('/forgot-password/reset/fail')
        }, 300)
        return
      }
      setEmail(result.email)
      setStage('ready')
    }

    void run()
    return () => {
      active = false
      if (timer) {
        window.clearTimeout(timer)
      }
    }
  }, [router, tErrors, token])

  const onSubmit = handleSubmit(async (values) => {
    setMessage(null)
    const result = await resetForgotPasswordAction({
      token,
      password: values.password,
      passwordConfirm: values.passwordConfirm,
    })

    if (!result.ok) {
      const localizedMessage =
        getLocalizedErrorMessage(tErrors, result.code, result.message) ??
        result.message
      setError('root', {
        type: 'server',
        message: localizedMessage,
      })
      return
    }

    router.replace('/forgot-password/reset/success')
  })

  if (stage === 'loading') {
    return (
      <AuthStatusCard
        brand={t('brand')}
        title={t('loadingTitle')}
        subtitle={t('loadingSubtitle')}
        icon={<Loader2 className="h-7 w-7 animate-spin text-secondary" />}
        highlights={[
          {
            icon: <ShieldCheck className="h-full w-full" />,
            text: t('loadingNote'),
          },
        ]}
      />
    )
  }

  if (stage === 'fail') {
    return (
      <AuthStatusCard
        brand={t('brand')}
        title={t('failTitle')}
        subtitle={message ?? t('fail')}
        icon={<AlertCircle className="h-7 w-7 text-destructive" />}
        highlights={[
          {
            icon: <ShieldCheck className="h-full w-full" />,
            text: t('failNote'),
            tone: 'destructive',
          },
        ]}
        actions={
          <>
            <a
              href="/forgot-password"
              className="inline-flex h-12 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg shadow-black/10 transition hover:brightness-[1.02] active:brightness-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            >
              {t('retry')}
            </a>
          </>
        }
      />
    )
  }

  return (
    <AuthStatusCard
      brand={t('brand')}
      title={t('title')}
      subtitle={t('subtitle', { email: email || t('fallbackEmail') })}
      icon={<CheckCircle2 className="h-7 w-7 text-secondary" />}
      highlights={[
        {
          icon: <ShieldCheck className="h-full w-full" />,
          text: t('loadingNote'),
        },
      ]}
      actions={
        <form onSubmit={onSubmit} className="grid gap-4">
          <FormField
            label={t('passwordLabel')}
            htmlFor="forgot-reset-password"
            error={errors.password?.message}
            hint={t('passwordHint')}
          >
            <TextInput
              id="forgot-reset-password"
              type="password"
              autoComplete="new-password"
              placeholder={t('passwordPlaceholder')}
              invalid={Boolean(errors.password)}
              {...register('password', {
                required: t('passwordRequired'),
                minLength: { value: 8, message: t('passwordMin') },
              })}
            />
          </FormField>

          <FormField
            label={t('passwordConfirmLabel')}
            htmlFor="forgot-reset-password-confirm"
            error={errors.passwordConfirm?.message}
          >
            <TextInput
              id="forgot-reset-password-confirm"
              type="password"
              autoComplete="new-password"
              placeholder={t('passwordConfirmPlaceholder')}
              invalid={Boolean(errors.passwordConfirm)}
              {...register('passwordConfirm', {
                required: t('passwordConfirmRequired'),
                validate: (value) =>
                  value === watch('password') || t('passwordConfirmInvalid'),
              })}
            />
          </FormField>

          {errors.root?.message ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {errors.root.message}
            </div>
          ) : message ? (
            <div className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground">
              {message}
            </div>
          ) : null}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t('submitting') : t('submit')}
          </Button>
        </form>
      }
    />
  )
}

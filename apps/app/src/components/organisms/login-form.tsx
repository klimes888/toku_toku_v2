'use client'

import * as React from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'
import { FormField } from '@/components/molecules/form-field'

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
  onSubmitPayload?: (payload: LoginPayload) => Promise<void> | void
}

function normalize(values: LoginFormValues): LoginPayload {
  return {
    email: values.email.trim().toLowerCase(),
    password: values.password,
    remember: Boolean(values.remember),
  }
}

export function LoginForm({ onSubmitPayload }: LoginFormProps) {
  const t = useTranslations('auth.login')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '', remember: true },
    mode: 'onSubmit',
  })

  const [submitMessage, setSubmitMessage] = React.useState<string | null>(null)

  const onSubmit = handleSubmit(async (values) => {
    setSubmitMessage(null)
    const payload = normalize(values)

    try {
      if (onSubmitPayload) {
        await onSubmitPayload(payload)
        setSubmitMessage(t('demoSent'))
        return
      }

      // 백엔드 연결 전까지는 형태 검증만 수행한다.
      await new Promise((resolve) => setTimeout(resolve, 450))
      setSubmitMessage(t('demoMode', { email: payload.email }))
    } catch (error) {
      setError('root', {
        type: 'server',
        message:
          error instanceof Error
            ? error.message
            : t('genericError'),
      })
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
          <TextInput
            id="login-email"
            autoComplete="email"
            inputMode="email"
            placeholder={t('emailPlaceholder')}
            invalid={Boolean(errors.email)}
            {...register('email', {
              required: t('emailRequired'),
              validate: (value) =>
                value.includes('@') || t('emailInvalid'),
            })}
          />
        </FormField>

        <FormField
          label={t('passwordLabel')}
          htmlFor="login-password"
          error={errors.password?.message}
          rightSlot={
            <Link href="/forgot-password" className="underline underline-offset-4">
              {t('forgotPassword')}
            </Link>
          }
        >
          <TextInput
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder={t('passwordPlaceholder')}
            invalid={Boolean(errors.password)}
            {...register('password', {
              required: t('passwordRequired'),
              minLength: { value: 8, message: t('passwordMin') },
            })}
          />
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
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {errors.root.message}
        </div>
      ) : submitMessage ? (
        <div className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground">
          {submitMessage}
        </div>
      ) : null}

      <div className="grid gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('submitting') : t('submit')}
        </Button>
        <Button type="button" variant="outline">
          {t('continueWithGoogle')}
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        {t('newHere')}{' '}
        <Link href="/signup" className="font-semibold text-foreground underline underline-offset-4">
          {t('signup')}
        </Link>
      </p>
    </form>
  )
}

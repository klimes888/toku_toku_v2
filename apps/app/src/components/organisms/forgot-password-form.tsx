'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import { CircleAlert, KeyRound, Mail, Send } from 'lucide-react'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'
import { FormField } from '@/components/molecules/form-field'
import { forgotPasswordAction } from '@/actions/forgot-password.actions'
import { getLocalizedErrorMessage } from '@/lib/error-message'

type ForgotPasswordFormValues = {
  email: string
}

export function ForgotPasswordForm() {
  const t = useTranslations('auth.forgotPassword')
  const tErrors = useTranslations()
  const router = useRouter()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<ForgotPasswordFormValues>({
    defaultValues: { email: '' },
    mode: 'onSubmit',
  })
  const [submitMessage, setSubmitMessage] = React.useState<string | null>(null)

  const onSubmit = handleSubmit(async (values) => {
    setSubmitMessage(null)
    const email = values.email.trim().toLowerCase()

    try {
      const result = await forgotPasswordAction({ email })
      if (!result.ok) {
        const localizedMessage =
          getLocalizedErrorMessage(tErrors, result.code, result.message) ??
          result.message
        throw new Error(localizedMessage)
      }
      setSubmitMessage(t('demoSent', { email: result.email }))
      router.push(`/forgot-password/send?email=${encodeURIComponent(result.email)}`)
    } catch (error) {
      setError('root', {
        type: 'server',
        message: error instanceof Error ? error.message : t('genericError'),
      })
    }
  })

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <div className="rounded-2xl border border-border bg-background/60 p-4">
        <p className="flex items-start gap-2 text-xs leading-6 text-muted-foreground">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {t('notice')}
        </p>
      </div>

      <FormField
        label={t('emailLabel')}
        htmlFor="forgot-email"
        error={errors.email?.message}
        hint={t('emailHint')}
      >
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <TextInput
            id="forgot-email"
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

      {errors.root?.message ? (
        <div className="flex items-start gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {errors.root.message}
        </div>
      ) : submitMessage ? (
        <div className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-foreground">
          {submitMessage}
        </div>
      ) : null}

      <div className="grid gap-3">
        <Button type="submit" disabled={isSubmitting}>
          <Send className="h-4 w-4" />
          {isSubmitting ? t('submitting') : t('submit')}
        </Button>
        <Link
          href="/login"
          className="inline-flex h-12 items-center justify-center rounded-2xl border border-border bg-transparent px-5 text-sm font-semibold text-foreground transition hover:bg-card active:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
        >
          {t('backToLogin')}
        </Link>
      </div>
    </form>
  )
}

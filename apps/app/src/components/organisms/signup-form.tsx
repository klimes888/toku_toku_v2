'use client'

import * as React from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'
import { FormField } from '@/components/molecules/form-field'

export type SignupFormValues = {
  name: string
  email: string
  password: string
  passwordConfirm: string
  agree: boolean
}

export type SignupPayload = {
  name: string
  email: string
  password: string
  agree: boolean
}

export type SignupFormProps = {
  onSubmitPayload?: (payload: SignupPayload) => Promise<void> | void
}

function normalize(values: SignupFormValues): SignupPayload {
  return {
    name: values.name.trim(),
    email: values.email.trim().toLowerCase(),
    password: values.password,
    agree: Boolean(values.agree),
  }
}

export function SignupForm({ onSubmitPayload }: SignupFormProps) {
  const t = useTranslations('auth.signup')
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    watch,
  } = useForm<SignupFormValues>({
    defaultValues: { name: '', email: '', password: '', passwordConfirm: '', agree: false },
    mode: 'onSubmit',
  })
  const [submitMessage, setSubmitMessage] = React.useState<string | null>(null)
  const password = watch('password')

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
      await new Promise((resolve) => setTimeout(resolve, 500))
      setSubmitMessage(t('demoMode', { email: payload.email }))
    } catch (error) {
      setError('root', {
        type: 'server',
        message: error instanceof Error ? error.message : t('genericError'),
      })
    }
  })

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <div className="grid gap-4">
        <FormField
          label={t('nameLabel')}
          htmlFor="signup-name"
          error={errors.name?.message}
        >
          <TextInput
            id="signup-name"
            autoComplete="name"
            placeholder={t('namePlaceholder')}
            invalid={Boolean(errors.name)}
            {...register('name', {
              required: t('nameRequired'),
              minLength: { value: 2, message: t('nameMin') },
            })}
          />
        </FormField>

        <FormField
          label={t('emailLabel')}
          htmlFor="signup-email"
          error={errors.email?.message}
          hint={t('emailHint')}
        >
          <TextInput
            id="signup-email"
            autoComplete="email"
            inputMode="email"
            placeholder={t('emailPlaceholder')}
            invalid={Boolean(errors.email)}
            {...register('email', {
              required: t('emailRequired'),
              validate: (value) => value.includes('@') || t('emailInvalid'),
            })}
          />
        </FormField>

        <FormField
          label={t('passwordLabel')}
          htmlFor="signup-password"
          error={errors.password?.message}
          hint={t('passwordHint')}
        >
          <TextInput
            id="signup-password"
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

        {password ? (
          <p className="rounded-2xl border border-border bg-background px-4 py-3 text-xs text-muted-foreground">
            {t('passwordRule')}
          </p>
        ) : null}

        <FormField
          label={t('passwordConfirmLabel')}
          htmlFor="signup-password-confirm"
          error={errors.passwordConfirm?.message}
        >
          <TextInput
            id="signup-password-confirm"
            type="password"
            autoComplete="new-password"
            placeholder={t('passwordConfirmPlaceholder')}
            invalid={Boolean(errors.passwordConfirm)}
            {...register('passwordConfirm', {
              required: t('passwordConfirmRequired'),
              validate: (value) => value === watch('password') || t('passwordConfirmInvalid'),
            })}
          />
        </FormField>

        <label className="flex items-start gap-3 text-sm leading-6 text-foreground">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 rounded border-input bg-background text-primary accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            {...register('agree', {
              required: t('agreeRequired'),
            })}
          />
          <span>
            {t('agree')}{' '}
            <Link href="#" className="underline underline-offset-4">
              {t('terms')}
            </Link>
          </span>
        </label>
        {errors.agree?.message ? (
          <p className="-mt-2 text-xs leading-5 text-destructive">{errors.agree.message}</p>
        ) : null}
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
        {t('alreadyMember')}{' '}
        <Link href="/login" className="font-semibold text-foreground underline underline-offset-4">
          {t('login')}
        </Link>
      </p>
    </form>
  )
}

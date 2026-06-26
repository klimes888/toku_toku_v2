'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { useTranslations } from 'next-intl'
import {
  BadgeCheck,
  CircleAlert,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
} from 'lucide-react'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'
import { FormField } from '@/components/molecules/form-field'
import { getLocalizedErrorMessage } from '@/lib/error-message'
import type { SignupActionResult } from '@/actions/signup.actions'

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
  onSubmitPayload?: (
    payload: SignupPayload,
  ) => Promise<SignupActionResult> | SignupActionResult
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
  const tErrors = useTranslations()
  const router = useRouter()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    watch,
  } = useForm<SignupFormValues>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      passwordConfirm: '',
      agree: false,
    },
    mode: 'onSubmit',
  })
  const [submitMessage, setSubmitMessage] = React.useState<string | null>(null)
  const password = watch('password')

  const onSubmit = handleSubmit(async (values) => {
    setSubmitMessage(null)
    const payload = normalize(values)

    try {
      if (onSubmitPayload) {
        const result = await onSubmitPayload(payload)
        if (!result.ok) {
          const localizedMessage =
            getLocalizedErrorMessage(tErrors, result.code, result.message) ??
            result.message
          throw new Error(localizedMessage)
        }
        setSubmitMessage(t('demoSent'))
        router.push(`/signup/send?email=${encodeURIComponent(result.email)}`)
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
          label={t('idLabel')}
          htmlFor="signup-name"
          error={errors.name?.message}
        >
          <div className="relative">
            <UserRound className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              id="signup-name"
              autoComplete="name"
              placeholder={t('idPlaceholder')}
              invalid={Boolean(errors.name)}
              className="pl-11"
              {...register('name', {
                required: t('idRequired'),
                minLength: { value: 2, message: t('idMin') },
              })}
            />
          </div>
        </FormField>

        <FormField
          label={t('emailLabel')}
          htmlFor="signup-email"
          error={errors.email?.message}
          hint={t('emailHint')}
        >
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              id="signup-email"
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
          htmlFor="signup-password"
          error={errors.password?.message}
          hint={t('passwordHint')}
        >
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              id="signup-password"
              type="password"
              autoComplete="new-password"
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

        {password ? (
          <p className="flex items-start gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-xs text-muted-foreground">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
            {t('passwordRule')}
          </p>
        ) : null}

        <FormField
          label={t('passwordConfirmLabel')}
          htmlFor="signup-password-confirm"
          error={errors.passwordConfirm?.message}
        >
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <TextInput
              id="signup-password-confirm"
              type="password"
              autoComplete="new-password"
              placeholder={t('passwordConfirmPlaceholder')}
              invalid={Boolean(errors.passwordConfirm)}
              className="pl-11"
              {...register('passwordConfirm', {
                required: t('passwordConfirmRequired'),
                validate: (value) =>
                  value === watch('password') || t('passwordConfirmInvalid'),
              })}
            />
          </div>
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
          <p className="-mt-2 text-xs leading-5 text-destructive">
            {errors.agree.message}
          </p>
        ) : null}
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
          <UserRound className="h-4 w-4" />
          {isSubmitting ? t('submitting') : t('submit')}
        </Button>
        <Button type="button" variant="outline">
          {t('continueWithGoogle')}
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        {t('alreadyMember')}{' '}
        <Link
          href="/login"
          className="font-semibold text-foreground underline underline-offset-4"
        >
          {t('login')}
        </Link>
      </p>
    </form>
  )
}

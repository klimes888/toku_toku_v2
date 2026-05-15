'use client'

import * as React from 'react'
import Link from 'next/link'
import { useForm } from 'react-hook-form'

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
        setSubmitMessage('로그인 요청을 보냈어요. 잠시만 기다려 주세요.')
        return
      }

      // 백엔드 연결 전까지는 형태 검증만 수행한다.
      await new Promise((resolve) => setTimeout(resolve, 450))
      setSubmitMessage(`데모 모드: ${payload.email}로 로그인 시도`)
    } catch (error) {
      setError('root', {
        type: 'server',
        message:
          error instanceof Error
            ? error.message
            : '로그인에 실패했어요. 잠시 후 다시 시도해 주세요.',
      })
    }
  })

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <div className="grid gap-4">
        <FormField
          label="이메일"
          htmlFor="login-email"
          error={errors.email?.message}
          hint="예: hello@toku-toku.app"
        >
          <TextInput
            id="login-email"
            autoComplete="email"
            inputMode="email"
            placeholder="이메일을 입력해 주세요"
            invalid={Boolean(errors.email)}
            {...register('email', {
              required: '이메일을 입력해 주세요.',
              validate: (value) =>
                value.includes('@') || '이메일 형식이 올바르지 않아요.',
            })}
          />
        </FormField>

        <FormField
          label="비밀번호"
          htmlFor="login-password"
          error={errors.password?.message}
          rightSlot={
            <Link href="/forgot-password" className="underline underline-offset-4">
              비밀번호를 잊으셨나요?
            </Link>
          }
        >
          <TextInput
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호를 입력해 주세요"
            invalid={Boolean(errors.password)}
            {...register('password', {
              required: '비밀번호를 입력해 주세요.',
              minLength: { value: 8, message: '8자 이상 입력해 주세요.' },
            })}
          />
        </FormField>

        <label className="flex items-center gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input bg-background text-primary accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            {...register('remember')}
          />
          로그인 상태 유지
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
          {isSubmitting ? '로그인 중...' : '로그인'}
        </Button>
        <Button type="button" variant="outline">
          Google로 계속하기
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        처음이신가요?{' '}
        <Link href="/signup" className="font-semibold text-foreground underline underline-offset-4">
          회원가입
        </Link>
      </p>
    </form>
  )
}


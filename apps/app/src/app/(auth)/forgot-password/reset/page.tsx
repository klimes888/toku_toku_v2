import { ForgotPasswordResetClient } from '@/components/organisms/forgot-password-reset-client'

type ForgotPasswordResetPageProps = {
  searchParams?: Promise<{
    token?: string
  }>
}

export default async function ForgotPasswordResetPage({
  searchParams,
}: ForgotPasswordResetPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined
  const token = resolvedSearchParams?.token?.trim() || ''

  return <ForgotPasswordResetClient token={token} />
}

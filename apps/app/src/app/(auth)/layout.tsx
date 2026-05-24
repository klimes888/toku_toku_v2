import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'

import { AuthHeader } from '@/components/organisms/auth-header'
import { getMeAction } from '@/actions/auth.actions'

export default async function AuthLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  // const me = await getMeAction()
  // if (me.ok) redirect('/')

  return (
    <main className="dark relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_16%_14%,color-mix(in_oklab,var(--secondary)_20%,transparent)_0%,transparent_42%),radial-gradient(circle_at_80%_18%,color-mix(in_oklab,var(--primary)_17%,transparent)_0%,transparent_38%),radial-gradient(circle_at_14%_88%,color-mix(in_oklab,var(--accent)_24%,transparent)_0%,transparent_36%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(249,233,213,0.024)_1px,transparent_1px),linear-gradient(90deg,rgba(249,233,213,0.024)_1px,transparent_1px)] bg-[size:84px_84px]" />
      </div>
      <div className="relative z-10 flex min-h-screen flex-col">
        <AuthHeader />
        <div className="mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-6 py-14 md:px-10">
          {children}
        </div>
      </div>
    </main>
  )
}

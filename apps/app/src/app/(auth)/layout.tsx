import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import Image from 'next/image'

import { AuthHeader } from '@/components/organisms/auth-header'
import { getMeAction } from '@/actions/auth.actions'
import authBackground from '@/assets/auth_background.png'

export default async function AuthLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  // const me = await getMeAction()
  // if (me.ok) redirect('/')

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0">
        <Image
          src={authBackground}
          alt=""
          fill
          priority
          className="object-cover object-center scale-105 blur-[2px] opacity-55 saturate-125"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(255,214,170,0.28)_0%,transparent_34%),radial-gradient(circle_at_78%_18%,rgba(255,122,89,0.22)_0%,transparent_32%),radial-gradient(circle_at_50%_82%,rgba(29,78,137,0.18)_0%,transparent_38%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,12,14,0.24)_0%,rgba(12,12,14,0.56)_100%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,248,243,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,248,243,0.035)_1px,transparent_1px)] bg-[size:92px_92px] mix-blend-overlay opacity-40" />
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

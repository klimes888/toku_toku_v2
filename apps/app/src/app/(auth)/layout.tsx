import type { ReactNode } from 'react'

import { AuthHeader } from '@/components/organisms/auth-header'

export default function AuthLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <main className="dark relative min-h-screen overflow-hidden bg-[linear-gradient(135deg,#16100e_0%,#201613_46%,#0f0c0b_100%)] text-foreground">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(255,160,72,0.14),transparent_32%),radial-gradient(circle_at_80%_20%,_rgba(214,116,56,0.12),transparent_28%),radial-gradient(circle_at_15%_90%,_rgba(255,214,156,0.08),transparent_24%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:72px_72px] opacity-[0.12]" />
        <div className="absolute -top-36 left-1/4 h-96 w-96 rounded-full bg-[#f39a43]/10 blur-3xl" />
        <div className="absolute right-[-5rem] top-20 h-80 w-80 rounded-full bg-[#c76732]/14 blur-3xl" />
        <div className="absolute bottom-[-6rem] left-[-3rem] h-80 w-80 rounded-full bg-[#8b5d37]/12 blur-3xl" />
      </div>
      <div className="relative z-10 flex min-h-screen flex-col">
        <AuthHeader />
        <div className="mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-6 py-10">
          {children}
        </div>
      </div>
    </main>
  )
}

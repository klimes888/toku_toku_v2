'use client'

import * as React from 'react'

import { cn } from '@/lib/utils'

type AppHeaderVariant = 'auth' | 'discovery' | 'store'

type AppHeaderProps = {
  variant: AppHeaderVariant
  left: React.ReactNode
  right: React.ReactNode
  className?: string
  containerClassName?: string
}

const variantClassName: Record<AppHeaderVariant, string> = {
  auth: 'relative z-10 w-full border-b border-border/70 bg-card/55 text-foreground backdrop-blur-sm',
  discovery:
    'absolute top-0 right-0 left-0 z-30 border-b border-border bg-[color:var(--background)]/80 text-[color:var(--foreground)] backdrop-blur-sm',
  store:
    'sticky top-0 z-30 w-full border-b border-border bg-[color:var(--background)]/80 text-[color:var(--foreground)] backdrop-blur-sm',
}

const variantContainerClassName: Record<AppHeaderVariant, string> = {
  auth: 'mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4 md:px-10',
  discovery: 'mx-auto flex h-14 w-full items-center justify-between px-4 md:px-6',
  store: 'mx-auto flex h-14 w-full max-w-[960px] items-center justify-between px-4 md:px-6',
}

export function AppHeader({
  variant,
  left,
  right,
  className,
  containerClassName,
}: AppHeaderProps) {
  return (
    <header className={cn(variantClassName[variant], className)}>
      <div className={cn(variantContainerClassName[variant], containerClassName)}>
        <div className="min-w-0">{left}</div>
        <div className="flex items-center gap-2">{right}</div>
      </div>
    </header>
  )
}

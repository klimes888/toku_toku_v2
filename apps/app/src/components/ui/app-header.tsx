'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { useTheme } from 'next-themes'
import { toast } from 'sonner'
import { LogOut, Moon, Settings, Sun, User, UserCircle } from 'lucide-react'

import { useAuthContext } from '@/context/AuthContext'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

const iconButtonClass =
  'inline-flex items-center justify-center rounded-full border border-[color:var(--border)] bg-[color:var(--card)]/60 p-2 text-[color:var(--muted-foreground)] transition hover:text-[color:var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--background)]'

export function AppHeader() {
  const { user, logout } = useAuthContext()
  const { resolvedTheme, theme, setTheme } = useTheme()
  const [isLoggingOut, startLogout] = useTransition()
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const activeTheme = resolvedTheme ?? theme ?? 'system'
  const isDark = activeTheme === 'dark'
  const themeLabel = isMounted
    ? activeTheme === 'system'
      ? '시스템 모드'
      : isDark
        ? '다크 모드'
        : '라이트 모드'
    : '테마 설정'

  const initials = useMemo(() => {
    const source = user?.username || user?.email || ''
    return source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part: string) => part[0]?.toUpperCase() ?? '')
      .join('')
      .padEnd(2, '·')
  }, [user])

  const avatarUrl = useMemo(() => {
    if (!user || typeof user !== 'object') {
      return undefined
    }

    if (!('avatar' in user)) {
      return undefined
    }

    const avatarField = (user as Record<string, unknown>).avatar

    if (!avatarField) {
      return undefined
    }

    if (typeof avatarField === 'string') {
      return avatarField
    }

    if (
      typeof avatarField === 'object' &&
      avatarField !== null &&
      'url' in avatarField
    ) {
      const url = (avatarField as { url?: string }).url
      return typeof url === 'string' ? url : undefined
    }

    return undefined
  }, [user])

  const handleToggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark')
  }

  const handleLogout = () => {
    startLogout(async () => {
      await logout()
      toast.success('로그아웃 되었습니다.')
    })
  }

  const authenticatedControls = (
    <div className="flex items-center gap-3">
      <span className="text-xs font-medium text-[color:var(--muted-foreground)]">
        {themeLabel}
      </span>
      <button
        type="button"
        onClick={handleToggleTheme}
        className={iconButtonClass}
        aria-label="테마 전환"
        disabled={!isMounted}
      >
        {isMounted && isDark ? (
          <Moon className="size-4" />
        ) : (
          <Sun className="size-4" />
        )}
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="bg-[color:var(--card)]/60 inline-flex items-center gap-2 rounded-full border border-[color:var(--border)] px-2 py-1 text-sm text-[color:var(--foreground)] transition hover:border-[color:var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--background)]"
          >
            <Avatar className="bg-[color:var(--muted)]/40 size-8 border border-[color:var(--border)]">
              {avatarUrl ? (
                <AvatarImage
                  src={avatarUrl}
                  alt={user?.username ?? user?.email ?? '프로필'}
                />
              ) : (
                <AvatarFallback className="text-xs font-semibold text-[color:var(--foreground)]">
                  {initials}
                </AvatarFallback>
              )}
            </Avatar>
            <span className="hidden text-sm font-medium text-[color:var(--foreground)] sm:inline">
              {user?.username ?? user?.email ?? '프로필'}
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="bg-[color:var(--card)]/95 border border-[color:var(--border)] text-[color:var(--card-foreground)]"
        >
          <DropdownMenuLabel className="text-[color:var(--muted-foreground)]">
            안녕하세요, {user?.username ?? user?.email ?? '회원'}
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="border-[color:var(--border)]" />
          <DropdownMenuItem asChild>
            <Link href="/me" className="flex w-full items-center gap-2">
              <UserCircle className="size-4" />
              마이페이지
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link
              href="/settings/account"
              className="flex w-full items-center gap-2"
            >
              <User className="size-4" />
              회원 정보
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings" className="flex w-full items-center gap-2">
              <Settings className="size-4" />
              설정
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator className="border-[color:var(--border)]" />
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              if (!isLoggingOut) {
                handleLogout()
              }
            }}
            className="text-[color:var(--destructive)] focus:text-[color:var(--destructive)]"
          >
            <LogOut className="size-4" />
            {isLoggingOut ? '로그아웃 중...' : '로그아웃'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )

  const unauthenticatedControls = (
    <div className="flex items-center gap-3">
      <Link
        href="/auth/login"
        className="inline-flex items-center justify-center rounded-full border border-[color:var(--border)] bg-[color:var(--card)]/60 px-4 py-2 text-sm font-medium text-[color:var(--foreground)] transition hover:border-[color:var(--primary)] hover:text-[color:var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--background)]"
      >
        로그인
      </Link>
    </div>
  )

  return (
    <header className="bg-[color:var(--background)]/80 supports-[backdrop-filter]:bg-[color:var(--background)]/65 sticky top-0 z-40 border-b border-[color:var(--border)] text-[color:var(--foreground)] backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <Link
          href="/"
          className="text-lg font-semibold tracking-tight text-[color:var(--foreground)] hover:text-[color:var(--primary)]"
        >
          Lantern Warmth
        </Link>

        {user ? authenticatedControls : unauthenticatedControls}
      </div>
    </header>
  )
}

export default AppHeader

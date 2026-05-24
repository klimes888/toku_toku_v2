'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogIn, LogOut, Settings, UserCircle2, UserRound } from 'lucide-react'
import { toast } from 'sonner'

import { cn } from '@/lib/utils'
import { logoutAction, getMeAction } from '@/actions/auth.actions'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

type AccountMenuProps = {
  triggerClassName?: string
  withLabel?: boolean
  label?: string
}

type MeUser = {
  email?: string
  username?: string
} | null

function displayName(user: MeUser) {
  if (!user) return '게스트'
  return user.username || user.email || '회원'
}

export function AccountMenu({
  triggerClassName,
  withLabel = false,
  label = '계정',
}: AccountMenuProps) {
  const router = useRouter()
  const [user, setUser] = React.useState<MeUser>(null)
  const [loading, setLoading] = React.useState(true)
  const [isLoggingOut, startLogout] = React.useTransition()

  React.useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      const res = await getMeAction()
      if (cancelled) return
      if (res.ok) {
        const u = (res.user ?? null) as any
        setUser(u && typeof u === 'object' ? u : null)
      } else {
        setUser(null)
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const trigger = (
    <button
      type="button"
      className={cn(
        'inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-border bg-card/35 px-3 text-xs font-semibold text-foreground transition hover:bg-card/55 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
        !withLabel && 'w-9 px-0',
        triggerClassName,
      )}
      aria-label="계정"
    >
      <UserCircle2 className="h-4 w-4 text-secondary" />
      {withLabel ? <span className="hidden sm:inline">{label}</span> : null}
    </button>
  )

  // When logged out, clicking the account icon should navigate to login
  // instead of opening a dropdown.
  if (!loading && !user) {
    return (
      <Link href="/login" aria-label="로그인">
        {trigger}
      </Link>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-[220px] border-border/60 bg-card/95 backdrop-blur-sm"
      >
        <DropdownMenuLabel className="text-muted-foreground">
          {loading ? (
            '확인 중...'
          ) : user ? (
            <div className="grid gap-0.5">
              <span className="text-xs">안녕하세요, {displayName(user)}</span>
              {user.email ? (
                <span className="text-[11px] text-muted-foreground/90">
                  {user.email}
                </span>
              ) : null}
            </div>
          ) : (
            <span className="text-xs">로그인이 필요합니다.</span>
          )}
        </DropdownMenuLabel>

        <DropdownMenuSeparator className="bg-border/70" />

        {user ? (
          <>
            <DropdownMenuItem asChild>
              <Link href="/me" className="flex w-full items-center gap-2">
                <UserRound className="h-4 w-4" />
                프로필
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings" className="flex w-full items-center gap-2">
                <Settings className="h-4 w-4" />
                설정
              </Link>
            </DropdownMenuItem>

            <DropdownMenuSeparator className="bg-border/70" />

            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault()
                if (isLoggingOut) return
                startLogout(async () => {
                  const res = await logoutAction()
                  if (!res.ok) {
                    toast.error(res.error)
                    return
                  }
                  toast.success('로그아웃 되었습니다.')
                  setUser(null)
                  router.refresh()
                  router.replace('/')
                })
              }}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              {isLoggingOut ? '로그아웃 중...' : '로그아웃'}
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild>
              <Link href="/login" className="flex w-full items-center gap-2">
                <LogIn className="h-4 w-4" />
                로그인
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/signup" className="flex w-full items-center gap-2">
                <UserCircle2 className="h-4 w-4" />
                회원가입
              </Link>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

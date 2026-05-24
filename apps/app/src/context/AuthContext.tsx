'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

import { getMeAction, logoutAction } from '@/actions/auth.actions'

export type AuthUser = {
  id?: string
  username?: string
  email?: string
  avatar?: string | { url?: string }
}

export type AuthContextValue = {
  user: AuthUser | null
  status: 'loading' | 'authenticated' | 'unauthenticated'
  refreshMe: () => Promise<void>
  logout: () => Promise<{ ok: true } | { ok: false; error: string }>
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = React.useState<AuthUser | null>(null)
  const [status, setStatus] =
    React.useState<AuthContextValue['status']>('loading')

  console.log('res.user', user)
  const refreshMe = React.useCallback(async () => {
    setStatus('loading')
    const res = await getMeAction()

    if (res.ok && res.user && typeof res.user === 'object') {
      setUser(res.user as AuthUser)
      setStatus('authenticated')
    } else {
      setUser(null)
      setStatus('unauthenticated')
    }
  }, [])

  React.useEffect(() => {
    let cancelled = false
    ;(async () => {
      setStatus('loading')
      const res = await getMeAction()
      if (cancelled) return
      if (res.ok && res.user && typeof res.user === 'object') {
        setUser(res.user as AuthUser)
        setStatus('authenticated')
      } else {
        setUser(null)
        setStatus('unauthenticated')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const logout = React.useCallback(async () => {
    const res = await logoutAction()
    // Regardless of server response, reflect "logged out" locally and refresh
    // server components that rely on cookies.
    setUser(null)
    setStatus('unauthenticated')
    router.refresh()
    if (!res.ok) return { ok: false as const, error: res.error }
    return { ok: true as const }
  }, [router])

  const value = React.useMemo<AuthContextValue>(() => {
    return { user, status, refreshMe, logout }
  }, [logout, refreshMe, status, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuthContext(): AuthContextValue {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    return {
      user: null,
      status: 'unauthenticated',
      refreshMe: async () => {},
      logout: async () => ({ ok: true }),
    }
  }
  return ctx
}

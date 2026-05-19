'use client'

import * as React from 'react'

export type AuthUser = {
  id?: string
  username?: string
  email?: string
  avatar?: string | { url?: string }
}

export type AuthContextValue = {
  user: AuthUser | null
  logout: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const value = React.useMemo<AuthContextValue>(() => {
    return {
      user: null,
      logout: async () => {},
    }
  }, [])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuthContext(): AuthContextValue {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    return {
      user: null,
      logout: async () => {},
    }
  }
  return ctx
}


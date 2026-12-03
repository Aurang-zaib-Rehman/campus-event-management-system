import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authService from '../api/authService'
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/axiosClient'

const AuthContext = createContext(null)

export function getRoleHomePath(role) {
  switch (role) {
    case 'admin':
      return '/admin'
    case 'organizer':
      return '/organizer'
    case 'participant':
    default:
      return '/dashboard'
  }
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    localStorage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY))
  const [user, setUser] = useState(() => readStoredUser())
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)))

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
    setToken(null)
    setUser(null)
  }, [])

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser))
    setToken(nextToken)
    setUser(nextUser)
  }, [])

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (!activeToken) {
      setLoading(false)
      return null
    }

    try {
      const response = await authService.fetchCurrentUser()
      const freshUser = response?.data?.user ?? null
      if (freshUser) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(freshUser))
        setUser(freshUser)
        setToken(activeToken)
        return freshUser
      }
      clearSession()
      return null
    } catch {
      clearSession()
      return null
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  useEffect(() => {
    if (token) {
      refreshUser()
    } else {
      setLoading(false)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handleExpired = () => {
      clearSession()
      setLoading(false)
    }
    window.addEventListener('unievents:auth-expired', handleExpired)
    return () => window.removeEventListener('unievents:auth-expired', handleExpired)
  }, [clearSession])

  const login = useCallback(
    async (credentials) => {
      const response = await authService.login(credentials)
      const { token: nextToken, user: nextUser } = response.data
      persistSession(nextToken, nextUser)
      return nextUser
    },
    [persistSession]
  )

  const register = useCallback(
    async (payload) => {
      const response = await authService.register(payload)
      const { token: nextToken, user: nextUser } = response.data
      persistSession(nextToken, nextUser)
      return nextUser
    },
    [persistSession]
  )

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  const value = useMemo(() => {
    const role = user?.role ?? null
    return {
      user,
      token,
      loading,
      isAuthenticated: Boolean(token && user),
      isAdmin: role === 'admin',
      isOrganizer: role === 'organizer',
      isParticipant: role === 'participant',
      login,
      register,
      logout,
      refreshUser,
      getRoleHomePath,
    }
  }, [user, token, loading, login, register, logout, refreshUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return ctx
}

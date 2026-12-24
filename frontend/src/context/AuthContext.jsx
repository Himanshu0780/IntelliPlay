import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api, { UNAUTHORIZED_EVENT } from '../services/api'
import { clearToken, getToken, setToken } from '../utils/token'

const AuthContext = createContext(undefined)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true) // true while checking for a stored session

  // The API layer reports a 401 (expired, or revoked by a password change on
  // another device) — drop the session so RequireAuth sends us to /login.
  useEffect(() => {
    function handleUnauthorized() {
      clearToken()
      setUser(null)
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  useEffect(() => {
    async function loadCurrentUser() {
      if (!getToken()) {
        setIsLoading(false)
        return
      }
      try {
        const { data } = await api.get('/auth/me')
        setUser(data)
      } catch {
        clearToken()
      } finally {
        setIsLoading(false)
      }
    }
    loadCurrentUser()
  }, [])

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    setToken(data.access_token)
    const { data: me } = await api.get('/auth/me')
    setUser(me)
    return me
  }, [])

  const register = useCallback(
    async (username, email, password) => {
      await api.post('/auth/register', { username, email, password })
      return login(email, password) // auto-login right after account creation
    },
    [login],
  )

  const logout = useCallback(() => {
    clearToken()
    setUser(null)
  }, [])

  const value = {
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

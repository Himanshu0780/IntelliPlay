import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { SettingsProvider } from '../../context/SettingsProvider'
import LoadingScreen from './LoadingScreen'

export default function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingScreen />

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <SettingsProvider>
      <Outlet />
    </SettingsProvider>
  )
}

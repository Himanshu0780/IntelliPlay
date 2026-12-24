import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import LoadingScreen from './LoadingScreen'

/** Keeps signed-in users off /login and /register. */
export default function RequireGuest() {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingScreen />

  if (isAuthenticated) {
    // Signing in flips this guard before LoginPage's own redirect can run, so
    // the guard has to honor where the person was headed (RequireAuth leaves
    // it in the router state) — otherwise everyone always lands on the dashboard.
    return <Navigate to={location.state?.from?.pathname || '/dashboard'} replace />
  }

  return <Outlet />
}

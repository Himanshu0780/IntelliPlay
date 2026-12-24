import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './layouts/AppLayout'
import AuthLayout from './layouts/AuthLayout'
import RequireAuth from './components/common/RequireAuth'
import RequireGuest from './components/common/RequireGuest'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DashboardPage from './pages/DashboardPage'
import ChessPage from './pages/ChessPage'
import TicTacToePage from './pages/TicTacToePage'
import SudokuPage from './pages/SudokuPage'
import NotFoundPage from './pages/NotFoundPage'
import LoadingScreen from './components/common/LoadingScreen'

// Pages that aren't needed on first paint load on demand, so their weight
// (Chart.js for Statistics; the tabs, forms, and dialog for Profile and
// Settings) isn't paid by every visit to the Dashboard or a game.
const StatisticsPage = lazy(() => import('./pages/StatisticsPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function Lazy({ children }) {
  return <Suspense fallback={<LoadingScreen />}>{children}</Suspense>
}

export default function App() {
  return (
    <Routes>
      {/* Public — redirects to /dashboard if already signed in */}
      <Route element={<RequireGuest />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      {/* Protected — redirects to /login if not signed in */}
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/chess" element={<ChessPage />} />
          <Route path="/tictactoe" element={<TicTacToePage />} />
          <Route path="/sudoku" element={<SudokuPage />} />
          <Route path="/statistics" element={<Lazy><StatisticsPage /></Lazy>} />
          <Route path="/profile" element={<Lazy><ProfilePage /></Lazy>} />
          <Route path="/settings" element={<Lazy><SettingsPage /></Lazy>} />
        </Route>
      </Route>

      {/* Unknown routes don't need the full app chrome or an auth check */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

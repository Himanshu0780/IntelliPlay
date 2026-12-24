import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, Bell, Sun, Moon, User, Settings as SettingsIcon, LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import NotificationsPanel from './NotificationsPanel'
import Avatar from '../ui/Avatar'

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/chess': 'Chess AI',
  '/tictactoe': 'Tic-Tac-Toe AI',
  '/sudoku': 'Sudoku Solver',
  '/statistics': 'Statistics & Analytics',
  '/profile': 'Profile',
  '/settings': 'Settings',
}

export default function Navbar({ onOpenMobileSidebar }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { user, logout } = useAuth()
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const title = PAGE_TITLES[location.pathname] || 'IntelliPlay'

  function handleLogout() {
    setUserOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
      <button
        onClick={onOpenMobileSidebar}
        className="rounded-lg p-2 text-content-muted hover:bg-surface-alt lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <h1 className="font-display text-lg font-semibold text-content sm:text-xl">{title}</h1>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <button
          onClick={toggleTheme}
          className="rounded-lg p-2 text-content-muted transition-colors hover:bg-surface-alt hover:text-content"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>

        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen((v) => !v)
              setUserOpen(false)
            }}
            className="rounded-lg p-2 text-content-muted transition-colors hover:bg-surface-alt hover:text-content"
            aria-label="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
          </button>
          <AnimatePresence>
            {notifOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-border bg-surface p-4 shadow-soft"
                >
                  <NotificationsPanel onNavigate={() => setNotifOpen(false)} />
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        <div className="relative">
          <button
            onClick={() => {
              setUserOpen((v) => !v)
              setNotifOpen(false)
            }}
            className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-surface-alt"
          >
            <Avatar name={user?.username} size="sm" />
            <span className="hidden text-sm font-medium text-content sm:inline">{user?.username}</span>
          </button>
          <AnimatePresence>
            {userOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setUserOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-border bg-surface p-2 shadow-soft"
                >
                  <Link
                    to="/profile"
                    onClick={() => setUserOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-content transition-colors hover:bg-surface-alt"
                  >
                    <User className="h-4 w-4" /> Profile
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setUserOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-content transition-colors hover:bg-surface-alt"
                  >
                    <SettingsIcon className="h-4 w-4" /> Settings
                  </Link>
                  <div className="my-1 border-t border-border" />
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger/10"
                  >
                    <LogOut className="h-4 w-4" /> Log out
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}

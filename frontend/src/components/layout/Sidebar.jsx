import { NavLink } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { LayoutDashboard, Crown, Hash, Grid3x3, BarChart3, User, Settings, ChevronsLeft, ChevronsRight, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import LogoMark from '../common/LogoMark'
import Tooltip from '../ui/Tooltip'
import Avatar from '../ui/Avatar'

const PRIMARY_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/chess', label: 'Chess AI', icon: Crown },
  { to: '/tictactoe', label: 'Tic-Tac-Toe', icon: Hash },
  { to: '/sudoku', label: 'Sudoku', icon: Grid3x3 },
]

const SECONDARY_LINKS = [
  { to: '/statistics', label: 'Analytics', icon: BarChart3 },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function NavItem({ to, label, icon: Icon, collapsed, onNavigate }) {
  return (
    <Tooltip label={label} show={collapsed}>
      <NavLink
        to={to}
        onClick={onNavigate}
        className={({ isActive }) =>
          `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
            isActive ? 'text-primary' : 'text-content-muted hover:bg-surface-alt hover:text-content'
          } ${collapsed ? 'justify-center' : ''}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId="sidebar-active-pill"
                className="absolute inset-0 rounded-xl bg-primary/10"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
            <Icon className="relative h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
            {!collapsed && <span className="relative truncate">{label}</span>}
          </>
        )}
      </NavLink>
    </Tooltip>
  )
}

function SidebarContent({ collapsed, onToggleCollapse, onCloseMobile }) {
  const { user } = useAuth()

  return (
    <div className="flex h-full flex-col bg-surface/70 backdrop-blur-xl">
      <div className={`flex items-center gap-2.5 px-4 py-5 ${collapsed ? 'justify-center px-2' : ''}`}>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-secondary/20">
          <LogoMark className="h-4 w-4" />
        </div>
        {!collapsed && (
          <span className="truncate font-display text-lg font-bold tracking-tight text-content">IntelliPlay</span>
        )}
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="ml-auto rounded-lg p-1.5 text-content-muted hover:bg-surface-alt lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {PRIMARY_LINKS.map((link) => (
          <NavItem key={link.to} {...link} collapsed={collapsed} onNavigate={onCloseMobile} />
        ))}
        <div className={`my-3 border-t border-border ${collapsed ? 'mx-1' : ''}`} />
        {SECONDARY_LINKS.map((link) => (
          <NavItem key={link.to} {...link} collapsed={collapsed} onNavigate={onCloseMobile} />
        ))}
      </nav>

      <div className="border-t border-border p-3">
        <div className={`flex items-center gap-3 rounded-xl bg-surface-alt/60 p-2.5 ${collapsed ? 'justify-center' : ''}`}>
          <Avatar name={user?.username} size="sm" />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-content">{user?.username}</p>
              <p className="flex items-center gap-1.5 text-xs text-content-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                Online
              </p>
            </div>
          )}
        </div>
      </div>

      {onToggleCollapse && (
        <button
          onClick={onToggleCollapse}
          className="hidden items-center justify-center gap-2 border-t border-border py-3 text-content-muted transition-colors hover:bg-surface-alt hover:text-content lg:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </button>
      )}
    </div>
  )
}

export default function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  return (
    <>
      <motion.aside
        animate={{ width: collapsed ? 80 : 260 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="sticky top-0 hidden h-screen shrink-0 border-r border-border lg:block"
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
      </motion.aside>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-40 bg-bg-deep/70 backdrop-blur-sm lg:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-[260px] border-r border-border lg:hidden"
            >
              <SidebarContent collapsed={false} onCloseMobile={onCloseMobile} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

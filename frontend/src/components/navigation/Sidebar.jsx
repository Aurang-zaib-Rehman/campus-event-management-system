import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRightOnRectangle,
  HiOutlineCalendarDays,
  HiOutlineShieldCheck,
  HiOutlineSquares2X2,
  HiOutlineTicket,
  HiOutlineXMark,
} from 'react-icons/hi2'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'

export default function Sidebar({ isOpen, onClose }) {
  const { user, isAdmin, isOrganizer, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const workspaceItems = [
    ...(isAdmin
      ? [{ to: '/admin', label: 'Admin Governance', icon: HiOutlineShieldCheck }]
      : []),
    ...(isAdmin || isOrganizer
      ? [{ to: '/organizer', label: 'Organizer Workspace', icon: HiOutlineSquares2X2 }]
      : []),
    ...(isOrganizer
      ? [{ to: '/dashboard', label: 'My Passes & Certs', icon: HiOutlineTicket }]
      : []),
  ]

  const portalItems = [
    { to: '/', label: 'Public Event Feed', icon: HiOutlineCalendarDays, end: true },
    { to: '/verify', label: 'Verify Certificate', icon: HiOutlineAcademicCap },
  ]

  const handleLogout = () => {
    logout()
    onClose?.()
    toast.info('Signed out', 'Your session has been cleared.')
    navigate('/login')
  }

  return (
    <>
      {/* Strict z-40 mobile backdrop overlay per UI_DESIGN.md */}
      {isOpen ? (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
        />
      ) : null}

      {/* Strict z-50 sidebar sits ABOVE topbar (z-30) on mobile so close button is never obscured */}
      <aside
        aria-label="Workspace sidebar"
        className={[
          'fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-out',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <Link
            to="/"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-800 text-white">
              <HiOutlineAcademicCap className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-slate-900">
                UniEvents
              </span>
              <span className="block text-[11px] text-slate-500">
                {isAdmin ? 'Admin Console' : 'Organizer Studio'}
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800"
          >
            <HiOutlineXMark className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Management
            </p>
            <div className="space-y-1">
              {workspaceItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      [
                        'flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : 'text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900',
                      ].join(' ')
                    }
                  >
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          </div>

          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Campus Portal
            </p>
            <div className="space-y-1">
              {portalItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      [
                        'flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : 'text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900',
                      ].join(' ')
                    }
                  >
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </div>
          </div>
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3 bg-slate-50">
          {user ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 truncate">{user.full_name}</p>
                <StatusBadge status={user.role} showIcon={false} />
              </div>
              <p className="text-xs text-slate-600 truncate">
                {user.department || user.email}
              </p>
              {user.reg_no ? (
                <p className="text-xs font-mono text-slate-500">{user.reg_no}</p>
              ) : null}
            </div>
          ) : null}

          <Button
            variant="secondary"
            size="sm"
            fullWidth
            leftIcon={HiOutlineArrowRightOnRectangle}
            onClick={handleLogout}
          >
            Sign Out
          </Button>
        </div>
      </aside>
    </>
  )
}

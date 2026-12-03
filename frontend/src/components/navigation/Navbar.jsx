import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRightOnRectangle,
  HiOutlineBars3,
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

function buildNavItems(role) {
  if (role === 'admin') {
    return [
      { to: '/', label: 'Events', icon: HiOutlineCalendarDays, end: true },
      { to: '/admin', label: 'Admin Governance', icon: HiOutlineShieldCheck },
      { to: '/organizer', label: 'Organizer Panel', icon: HiOutlineSquares2X2 },
      { to: '/verify', label: 'Verify', icon: HiOutlineAcademicCap },
    ]
  }

  if (role === 'organizer') {
    return [
      { to: '/', label: 'Events', icon: HiOutlineCalendarDays, end: true },
      { to: '/organizer', label: 'Organizer Panel', icon: HiOutlineSquares2X2 },
      { to: '/dashboard', label: 'My Passes', icon: HiOutlineTicket },
      { to: '/verify', label: 'Verify', icon: HiOutlineAcademicCap },
    ]
  }

  if (role === 'participant') {
    return [
      { to: '/', label: 'Events', icon: HiOutlineCalendarDays, end: true },
      { to: '/dashboard', label: 'My Passes & Certs', icon: HiOutlineTicket },
      { to: '/verify', label: 'Verify', icon: HiOutlineAcademicCap },
    ]
  }

  return [
    { to: '/', label: 'Events', icon: HiOutlineCalendarDays, end: true },
    { to: '/verify', label: 'Verify Certificate', icon: HiOutlineShieldCheck },
  ]
}

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navItems = buildNavItems(user?.role ?? null)

  const handleLogout = () => {
    logout()
    setMobileMenuOpen(false)
    toast.info('Signed out', 'Your session has been cleared.')
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8 min-w-0">
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-800 text-white">
              <HiOutlineAcademicCap className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight text-slate-900">
              UniEvents
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                        : 'text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900',
                    ].join(' ')
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <div className="flex items-center gap-2.5 pr-1">
                <div className="text-right leading-tight">
                  <p className="text-sm font-medium text-slate-900 truncate max-w-[160px]">
                    {user.full_name}
                  </p>
                  {user.reg_no ? (
                    <p className="text-xs font-mono text-slate-500">{user.reg_no}</p>
                  ) : (
                    <p className="text-xs text-slate-500 truncate max-w-[160px]">
                      {user.department || user.email}
                    </p>
                  )}
                </div>
                <StatusBadge status={user.role} showIcon={false} />
              </div>

              <Button
                variant="secondary"
                size="sm"
                leftIcon={HiOutlineArrowRightOnRectangle}
                onClick={handleLogout}
              >
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Create Account
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800"
        >
          {mobileMenuOpen ? (
            <HiOutlineXMark className="w-5 h-5" aria-hidden="true" />
          ) : (
            <HiOutlineBars3 className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen ? (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-3 pb-4 space-y-3 shadow-sm">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    [
                      'flex min-h-[44px] items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                        : 'text-slate-700 hover:bg-slate-100',
                    ].join(' ')
                  }
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          <div className="border-t border-slate-200 pt-3">
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {user.full_name}
                    </p>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      {user.reg_no || user.email}
                    </p>
                  </div>
                  <StatusBadge status={user.role} showIcon={false} />
                </div>
                <Button
                  variant="secondary"
                  fullWidth
                  leftIcon={HiOutlineArrowRightOnRectangle}
                  onClick={handleLogout}
                >
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="secondary" fullWidth>
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" fullWidth>
                    Create Account
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </header>
  )
}

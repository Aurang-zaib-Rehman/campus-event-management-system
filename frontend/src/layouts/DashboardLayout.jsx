import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { HiOutlineBars3 } from 'react-icons/hi2'
import { useAuth } from '../context/AuthContext'
import StatusBadge from '../components/common/StatusBadge'
import Sidebar from '../components/navigation/Sidebar'

function resolveTopbarTitle(pathname) {
  if (pathname.startsWith('/admin')) return 'Campus Governance & Analytics'
  if (pathname.startsWith('/organizer/events/')) return 'Event Roster & Gate Check-In'
  if (pathname.startsWith('/organizer')) return 'Organizer Workspace'
  return 'Workspace'
}

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user } = useAuth()
  const { pathname } = useLocation()

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Strict z-30 sticky topbar sits below Sidebar (z-50) on mobile */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
              className="lg:hidden inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800"
            >
              <HiOutlineBars3 className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {resolveTopbarTitle(pathname)}
            </h1>
          </div>

          {user ? (
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="hidden sm:inline text-sm text-slate-600 truncate max-w-[180px]">
                {user.full_name}
              </span>
              <StatusBadge status={user.role} />
            </div>
          ) : null}
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

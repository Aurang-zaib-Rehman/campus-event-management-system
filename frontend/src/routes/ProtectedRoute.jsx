import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getRoleHomePath, useAuth } from '../context/AuthContext'
import SkeletonCard from '../components/common/SkeletonCard'

function AuthLoadingShell() {
  return (
    <div className="max-w-4xl mx-auto py-12 px-4 space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SkeletonCard variant="kpi" count={2} />
      </div>
      <SkeletonCard variant="table" count={4} />
    </div>
  )
}

export function ProtectedRoute({ allowedRoles = [] }) {
  const { user, isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <AuthLoadingShell />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHomePath(user.role)} replace />
  }

  return <Outlet />
}

export function GuestOnlyRoute() {
  const { user, isAuthenticated, loading } = useAuth()

  if (loading) {
    return <AuthLoadingShell />
  }

  if (isAuthenticated && user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />
  }

  return <Outlet />
}

export default ProtectedRoute

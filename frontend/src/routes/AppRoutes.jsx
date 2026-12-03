import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import PublicLayout from '../layouts/PublicLayout'
import DashboardLayout from '../layouts/DashboardLayout'
import { GuestOnlyRoute, ProtectedRoute } from './ProtectedRoute'
import SkeletonCard from '../components/common/SkeletonCard'
import HomeEvents from '../pages/public/HomeEvents'
import EventDetails from '../pages/public/EventDetails'
import VerifyCert from '../pages/public/VerifyCert'
import Login from '../pages/public/Login'
import Register from '../pages/public/Register'
import OrganizerDashboard from '../pages/organizer/OrganizerDashboard'
import NotFound from '../pages/NotFound'

// Route-level code splitting for heavier modules (QR Pass/PDF export, QR Camera Scanner, Admin Console)
const ParticipantDashboard = lazy(() => import('../pages/participant/ParticipantDashboard'))
const EventRoster = lazy(() => import('../pages/organizer/EventRoster'))
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'))

function RouteFallback() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SkeletonCard variant="kpi" count={3} />
      </div>
      <SkeletonCard variant="table" count={4} />
    </div>
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public & Participant Shell */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomeEvents />} />
        <Route path="/events/:id" element={<EventDetails />} />
        <Route path="/verify" element={<VerifyCert />} />

        {/* Guest-Only Auth Routes (redirects authenticated users by role) */}
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Participant & Organizer Digital Passes / Certificates */}
        <Route element={<ProtectedRoute allowedRoles={['participant', 'organizer']} />}>
          <Route
            path="/dashboard"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ParticipantDashboard />
              </Suspense>
            }
          />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Organizer & Super Admin Workspace Shell */}
      <Route element={<ProtectedRoute allowedRoles={['organizer', 'admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/organizer" element={<OrganizerDashboard />} />
          <Route
            path="/organizer/events/:id"
            element={
              <Suspense fallback={<RouteFallback />}>
                <EventRoster />
              </Suspense>
            }
          />
        </Route>
      </Route>

      {/* Super Admin Governance Console */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route
            path="/admin"
            element={
              <Suspense fallback={<RouteFallback />}>
                <AdminDashboard />
              </Suspense>
            }
          />
        </Route>
      </Route>
    </Routes>
  )
}

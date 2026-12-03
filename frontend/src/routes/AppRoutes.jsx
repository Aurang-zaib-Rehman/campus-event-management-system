import { Route, Routes } from 'react-router-dom'
import {
  HiOutlineShieldCheck,
  HiOutlineSquares2X2,
  HiOutlineTicket,
} from 'react-icons/hi2'
import PublicLayout from '../layouts/PublicLayout'
import DashboardLayout from '../layouts/DashboardLayout'
import { GuestOnlyRoute, ProtectedRoute } from './ProtectedRoute'
import EmptyState from '../components/common/EmptyState'
import HomeEvents from '../pages/public/HomeEvents'
import EventDetails from '../pages/public/EventDetails'
import Login from '../pages/public/Login'
import Register from '../pages/public/Register'
import OrganizerDashboard from '../pages/organizer/OrganizerDashboard'
import NotFound from '../pages/NotFound'

function PhasePlaceholder({ icon, title, description, actionLabel, actionTo }) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      actionLabel={actionLabel}
      actionTo={actionTo}
    />
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public & Participant Shell */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomeEvents />} />
        <Route path="/events/:id" element={<EventDetails />} />

        <Route
          path="/verify"
          element={
            <PhasePlaceholder
              icon={HiOutlineShieldCheck}
              title="Official Credential Verification"
              description="Public certificate lookup via unique CERT-YYYY-XXXXXX codes will be enabled in Phase 4."
              actionLabel="Back to Events"
              actionTo="/"
            />
          }
        />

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
              <PhasePlaceholder
                icon={HiOutlineTicket}
                title="Participant Dashboard"
                description="Your Digital Event Passes (QR) and verifiable PDF certificates will appear here in Phases 3 and 4."
                actionLabel="Browse Events"
                actionTo="/"
              />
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
              <PhasePlaceholder
                icon={HiOutlineSquares2X2}
                title="Event Roster & Gate Check-In"
                description="Live attendee roster, QR camera check-in scanner, and bulk certificate issuance will be activated in Phases 3 and 4."
                actionLabel="Back to Organizer Workspace"
                actionTo="/organizer"
              />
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
              <PhasePlaceholder
                icon={HiOutlineShieldCheck}
                title="Super Admin Governance"
                description="Campus-wide analytics, user role management, event oversight, and certificate revocation will be activated in Phase 4."
                actionLabel="Open Organizer Workspace"
                actionTo="/organizer"
              />
            }
          />
        </Route>
      </Route>
    </Routes>
  )
}

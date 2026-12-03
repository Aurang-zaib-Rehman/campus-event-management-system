import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  HiOutlineAcademicCap,
  HiOutlineCalendarDays,
  HiOutlineCheckBadge,
  HiOutlineExclamationTriangle,
  HiOutlinePlus,
  HiOutlineUsers,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { getEvents, updateEventStatus } from '../../api/eventService'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import KpiStatCard from '../../components/common/KpiStatCard'
import SkeletonCard from '../../components/common/SkeletonCard'
import EventFormModal from '../../components/events/EventFormModal'
import OrganizerEventList from '../../components/events/OrganizerEventList'

export default function OrganizerDashboard() {
  useDocumentTitle('Organizer Workspace')

  const { isAdmin } = useAuth()
  const toast = useToast()

  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [busyEventId, setBusyEventId] = useState(null)

  const loadManagedEvents = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const response = await getEvents({ mine: true })
      setEvents(response?.data?.events || [])
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to load managed events.')
      setErrorMsg(parsed.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadManagedEvents()
  }, [loadManagedEvents])

  const kpis = useMemo(() => {
    const totalEvents = events.length
    const totalRegistrations = events.reduce((acc, e) => acc + Number(e.registered_count || 0), 0)
    const totalAttended = events.reduce((acc, e) => acc + Number(e.attended_count || 0), 0)
    const attendanceRate =
      totalRegistrations > 0 ? Math.round((totalAttended / totalRegistrations) * 100) : 0
    const issuedEventCount = events.filter((e) => Number(e.certificates_issued) === 1).length

    return { totalEvents, totalRegistrations, totalAttended, attendanceRate, issuedEventCount }
  }, [events])

  const openCreateModal = () => {
    setEditingEvent(null)
    setFormModalOpen(true)
  }

  const openEditModal = (event) => {
    setEditingEvent(event)
    setFormModalOpen(true)
  }

  const handleSavedEvent = () => {
    loadManagedEvents()
  }

  const handleStartCheckIn = async (event) => {
    setBusyEventId(event.event_id)
    try {
      await updateEventStatus(event.event_id, 'ongoing')
      toast.success('Gate check-in opened', `"${event.title}" is now marked ongoing.`)
      await loadManagedEvents()
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to update event status.')
      toast.error('Status update failed', parsed.message)
    } finally {
      setBusyEventId(null)
    }
  }

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return
    setBusyEventId(cancelTarget.event_id)
    try {
      await updateEventStatus(cancelTarget.event_id, 'cancelled')
      toast.warning(
        'Event cancelled',
        `"${cancelTarget.title}" has been cancelled and logged to the audit trail.`
      )
      setCancelTarget(null)
      await loadManagedEvents()
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to cancel event.')
      toast.error('Cancellation failed', parsed.message)
    } finally {
      setBusyEventId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            {isAdmin ? 'All Campus Events' : 'My Organized Events'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Publish events, monitor live seat bookings, open gate check-in, and manage attendee
            rosters.
          </p>
        </div>

        <Button variant="primary" leftIcon={HiOutlinePlus} onClick={openCreateModal}>
          Create Event
        </Button>
      </div>

      {/* KPI Strip */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard variant="kpi" count={4} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiStatCard
            label={isAdmin ? 'Total Events' : 'My Events'}
            value={kpis.totalEvents}
            subtitle="Active and historical events"
            icon={HiOutlineCalendarDays}
            tone="indigo"
          />
          <KpiStatCard
            label="Total Registrations"
            value={kpis.totalRegistrations}
            subtitle="Confirmed student bookings"
            icon={HiOutlineUsers}
            tone="slate"
          />
          <KpiStatCard
            label="Verified Attendance Rate"
            value={`${kpis.attendanceRate}%`}
            subtitle={`${kpis.totalAttended} verified check-ins`}
            icon={HiOutlineCheckBadge}
            tone="emerald"
          />
          <KpiStatCard
            label="Certificates Issued"
            value={kpis.issuedEventCount}
            subtitle="Completed events with issued UIDs"
            icon={HiOutlineAcademicCap}
            tone="amber"
          />
        </div>
      )}

      {/* Events List / States */}
      {loading ? (
        <SkeletonCard variant="table" count={5} />
      ) : errorMsg ? (
        <EmptyState
          icon={HiOutlineExclamationTriangle}
          title="Unable to load events"
          description={errorMsg}
          actionLabel="Retry"
          onAction={loadManagedEvents}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon={HiOutlineCalendarDays}
          title="No events created yet"
          description="Create your first campus workshop, seminar, or hackathon to begin accepting QR ticket registrations."
          actionLabel="Create Event"
          onAction={openCreateModal}
        />
      ) : (
        <OrganizerEventList
          events={events}
          busyEventId={busyEventId}
          onEdit={openEditModal}
          onStartCheckIn={handleStartCheckIn}
          onRequestCancel={setCancelTarget}
        />
      )}

      {/* Create / Edit Event Modal */}
      <EventFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        initialEvent={editingEvent}
        onSaved={handleSavedEvent}
      />

      {/* Cancel Event Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        variant="danger"
        title="Cancel Campus Event"
        description={
          cancelTarget
            ? `Cancelling "${cancelTarget.title}" will immediately block new registrations, gate check-ins, and certificate issuance. This action cannot be undone.`
            : ''
        }
        confirmLabel="Confirm Cancellation"
        isLoading={Boolean(cancelTarget && busyEventId === cancelTarget.event_id)}
      />
    </div>
  )
}

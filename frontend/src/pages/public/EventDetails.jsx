import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowLeft,
  HiOutlineBuildingOffice2,
  HiOutlineCalendar,
  HiOutlineCalendarDays,
  HiOutlineClock,
  HiOutlineExclamationTriangle,
  HiOutlineMapPin,
  HiOutlineQrCode,
  HiOutlineTicket,
  HiOutlineUsers,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { getEventById } from '../../api/eventService'
import { bookSeat, cancelRegistration } from '../../api/ticketService'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import { formatDateTime, formatEventDate, formatTimeRange } from '../../utils/formatters'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import SkeletonCard from '../../components/common/SkeletonCard'
import StatusBadge from '../../components/common/StatusBadge'

export default function EventDetails() {
  const { id } = useParams()
  const location = useLocation()
  const { user, isAuthenticated, isAdmin } = useAuth()
  const toast = useToast()

  const [event, setEvent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmMode, setConfirmMode] = useState(null) // 'book' | 'cancel' | null
  const [mutating, setMutating] = useState(false)

  useDocumentTitle(event ? event.title : 'Event Details')

  const loadEvent = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const response = await getEventById(id)
      setEvent(response?.data?.event || null)
    } catch (error) {
      const parsed = extractApiError(error, 'Could not load this event.')
      setErrorMsg(parsed.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadEvent()
  }, [loadEvent])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-5 w-36 rounded bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <SkeletonCard variant="event" count={1} />
          </div>
          <div className="lg:col-span-1">
            <SkeletonCard variant="kpi" count={2} />
          </div>
        </div>
      </div>
    )
  }

  if (errorMsg || !event) {
    return (
      <EmptyState
        icon={HiOutlineExclamationTriangle}
        title="Event unavailable"
        description={errorMsg || 'This event could not be found.'}
        actionLabel="Back to Campus Events"
        actionTo="/"
      />
    )
  }

  const registered = Number(event.registered_count || 0)
  const maxSeats = Math.max(1, Number(event.max_seats || 1))
  const seatsLeft = Math.max(0, Number(event.seats_left ?? maxSeats - registered))
  const fillPercent = Math.min(100, Math.round((registered / maxSeats) * 100))
  const isOwner = Boolean(user && Number(user.user_id) === Number(event.created_by))
  const userReg = event.user_registration
  const isDeadlinePassed =
    event.reg_deadline && new Date(event.reg_deadline.replace(' ', 'T')) < new Date()
  const isClosed = event.status === 'cancelled' || event.status === 'completed'
  const canCancelBooking = Boolean(
    userReg && Number(userReg.is_attended) === 0 && !isDeadlinePassed && !isClosed
  )

  const handleConfirmAction = async () => {
    if (!confirmMode) return
    setMutating(true)
    try {
      if (confirmMode === 'book') {
        await bookSeat(event.event_id)
        toast.success(
          'Registration confirmed',
          'Your Digital Event Pass with QR code is ready in My Passes.'
        )
      } else {
        await cancelRegistration(event.event_id)
        toast.info('Registration cancelled', 'Your seat has been released for other students.')
      }
      setConfirmMode(null)
      await loadEvent()
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to process registration request.')
      toast.error(
        confirmMode === 'book' ? 'Registration failed' : 'Cancellation failed',
        parsed.message
      )
      setConfirmMode(null)
      await loadEvent()
    } finally {
      setMutating(false)
    }
  }

  const certPolicyText =
    event.cert_policy === 'all_registered'
      ? 'Issued to all registered participants upon event completion'
      : 'Issued upon verified QR or manual gate attendance'

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
      >
        <HiOutlineArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Campus Events</span>
      </Link>

      {event.status === 'cancelled' ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-700"
        >
          <HiOutlineExclamationTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">This event has been cancelled</p>
            <p className="text-xs text-rose-700/90 mt-0.5">
              Registrations, gate check-ins, and certificate issuance are permanently disabled.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column: Banner & Structured Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {event.banner_url ? (
              <img
                src={event.banner_url}
                alt={event.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full relative flex flex-col justify-between p-8 bg-slate-100">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-45"
                  style={{
                    backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                    backgroundSize: '20px 20px',
                  }}
                />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-800">
                    {event.category}
                  </span>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-indigo-800">
                    <HiOutlineAcademicCap className="w-6 h-6" aria-hidden="true" />
                  </span>
                </div>
                <div className="relative z-10">
                  <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
                    {event.organizer_department || 'University Event'}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-900">{event.title}</p>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {event.category}
              </span>
              <StatusBadge status={event.status} />
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                {event.title}
              </h1>
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <HiOutlineBuildingOffice2 className="w-4 h-4 text-slate-400" aria-hidden="true" />
                <span>
                  Organized by <strong className="font-medium text-slate-900">{event.organizer_name}</strong>
                  {event.organizer_department ? ` — ${event.organizer_department}` : ''}
                </span>
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">
                Event Overview
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {event.description}
              </p>
            </div>
          </div>
        </div>

        {/* Right Sticky Action Card */}
        <aside className="lg:col-span-1 lg:sticky lg:top-24 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Schedule &amp; Registration</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified seat capacity and credential rules
            </p>
          </div>

          <dl className="space-y-3.5 text-sm">
            <div className="flex items-start gap-3">
              <HiOutlineCalendarDays className="w-5 h-5 text-indigo-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs text-slate-500">Event Date</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {formatEventDate(event.event_date, true)}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HiOutlineClock className="w-5 h-5 text-indigo-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs text-slate-500">Time</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {formatTimeRange(event.start_time, event.end_time)}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HiOutlineMapPin className="w-5 h-5 text-indigo-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs text-slate-500">Venue</dt>
                <dd className="font-medium text-slate-900">{event.venue}</dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HiOutlineCalendar className="w-5 h-5 text-indigo-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs text-slate-500">Registration Deadline</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {formatDateTime(event.reg_deadline)}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <HiOutlineAcademicCap className="w-5 h-5 text-indigo-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <dt className="text-xs text-slate-500">Certificate Policy</dt>
                <dd className="font-medium text-slate-900">{certPolicyText}</dd>
              </div>
            </div>
          </dl>

          {/* Seat Availability Meter */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <HiOutlineUsers className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Seat Availability
              </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {seatsLeft} left
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  seatsLeft === 0 ? 'bg-rose-600' : 'bg-indigo-800'
                }`}
                style={{ width: `${fillPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-600 tabular-nums">
              {registered} of {maxSeats} seats filled
            </p>
          </div>

          {/* Role-Aware Action CTA */}
          <div className="pt-1 space-y-2.5">
            {!isAuthenticated ? (
              <Link to="/login" state={{ from: location }} className="block">
                <Button variant="primary" fullWidth leftIcon={HiOutlineTicket}>
                  Sign In to Register
                </Button>
              </Link>
            ) : isAdmin || isOwner ? (
              <>
                <Link to={`/organizer/events/${event.event_id}`} className="block">
                  <Button variant="primary" fullWidth leftIcon={HiOutlineQrCode}>
                    Manage Roster &amp; Scanner
                  </Button>
                </Link>
                <p className="text-xs text-slate-500 text-center">
                  {isAdmin
                    ? 'Super Admins hold a governance role and cannot book participant seats.'
                    : 'You are the organizer of this event.'}
                </p>
              </>
            ) : userReg ? (
              <>
                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
                  <span className="font-medium">Seat Reserved</span>
                  <StatusBadge status={userReg.is_attended ? 'attended' : 'registered'} />
                </div>
                <Link to="/dashboard" className="block">
                  <Button variant="primary" fullWidth leftIcon={HiOutlineQrCode}>
                    View My Digital Pass
                  </Button>
                </Link>
                {canCancelBooking ? (
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={() => setConfirmMode('cancel')}
                    className="text-rose-700 hover:bg-rose-50 hover:border-rose-200"
                  >
                    Cancel Registration
                  </Button>
                ) : null}
              </>
            ) : isClosed ? (
              <Button variant="secondary" fullWidth disabled>
                {event.status === 'cancelled' ? 'Event Cancelled' : 'Event Completed'}
              </Button>
            ) : isDeadlinePassed ? (
              <Button variant="secondary" fullWidth disabled>
                Registration Deadline Passed
              </Button>
            ) : seatsLeft === 0 ? (
              <Button variant="secondary" fullWidth disabled>
                All Seats Filled
              </Button>
            ) : (
              <Button
                variant="primary"
                fullWidth
                leftIcon={HiOutlineTicket}
                onClick={() => setConfirmMode('book')}
              >
                Confirm Registration
              </Button>
            )}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmMode)}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmAction}
        isLoading={mutating}
        variant={confirmMode === 'cancel' ? 'danger' : 'primary'}
        title={confirmMode === 'cancel' ? 'Cancel Event Registration' : 'Confirm Seat Registration'}
        description={
          confirmMode === 'cancel'
            ? `Release your reserved seat for "${event.title}"? You can re-register later only if seats remain before the deadline.`
            : `Reserve your seat for "${event.title}" on ${formatEventDate(event.event_date, true)}? A unique QR Digital Pass will be generated immediately.`
        }
        confirmLabel={confirmMode === 'cancel' ? 'Cancel Registration' : 'Reserve Seat'}
      />
    </div>
  )
}

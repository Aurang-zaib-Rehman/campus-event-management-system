import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowDownTray,
  HiOutlineArrowLeft,
  HiOutlineCheckBadge,
  HiOutlineExclamationTriangle,
  HiOutlineMagnifyingGlass,
  HiOutlineQrCode,
  HiOutlineUsers,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { issueCertificates } from '../../api/certificateService'
import { checkInAttendee, getEventRoster } from '../../api/ticketService'
import { useToast } from '../../context/ToastContext'
import useDebounce from '../../hooks/useDebounce'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import { formatEventDate, formatTimeRange } from '../../utils/formatters'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import KpiStatCard from '../../components/common/KpiStatCard'
import SkeletonCard from '../../components/common/SkeletonCard'
import StatusBadge from '../../components/common/StatusBadge'
import AttendeeRosterList from '../../components/tickets/AttendeeRosterList'

const QrScannerModal = lazy(() => import('../../components/tickets/QrScannerModal'))

const ATTENDANCE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'attended', label: 'Checked In' },
  { value: 'pending', label: 'Pending' },
]

export default function EventRoster() {
  const { id } = useParams()
  const toast = useToast()

  const [eventInfo, setEventInfo] = useState(null)
  const [summary, setSummary] = useState(null)
  const [attendees, setAttendees] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const [search, setSearch] = useState('')
  const [attendance, setAttendance] = useState('all')
  const debouncedSearch = useDebounce(search, 300)

  const [scannerOpen, setScannerOpen] = useState(false)
  const [busyRegId, setBusyRegId] = useState(null)
  const [issueDialogOpen, setIssueDialogOpen] = useState(false)
  const [issueMode, setIssueMode] = useState('attended_only')
  const [issuing, setIssuing] = useState(false)

  useDocumentTitle(eventInfo ? `Roster — ${eventInfo.title}` : 'Event Roster')

  const loadRoster = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setErrorMsg('')
      try {
        const response = await getEventRoster(id, {
          search: debouncedSearch,
          attendance,
        })
        setEventInfo(response?.data?.event || null)
        setSummary(response?.data?.summary || null)
        setAttendees(response?.data?.attendees || [])
      } catch (error) {
        const parsed = extractApiError(error, 'Unable to load event roster.')
        setErrorMsg(parsed.message)
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [id, debouncedSearch, attendance]
  )

  useEffect(() => {
    loadRoster(false)
  }, [loadRoster])

  const handleOpenIssueDialog = () => {
    setIssueMode(eventInfo?.cert_policy || 'attended_only')
    setIssueDialogOpen(true)
  }

  const handleConfirmIssueCertificates = async () => {
    setIssuing(true)
    try {
      const response = await issueCertificates(id, issueMode)
      const data = response?.data || {}
      toast.success(
        'Certificates processed',
        response?.message ||
          `Issued ${data.issued_count ?? 0} new certificate(s) out of ${data.total_eligible ?? 0} eligible.`
      )
      setIssueDialogOpen(false)
      await loadRoster(true)
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to issue certificates.')
      toast.error('Issuance blocked', parsed.message)
    } finally {
      setIssuing(false)
    }
  }

  const handleManualCheckIn = async (row) => {
    setBusyRegId(row.reg_id)
    try {
      await checkInAttendee(id, { reg_id: row.reg_id })
      toast.success('Manual check-in recorded', `${row.full_name} marked as present.`)
      await loadRoster(true)
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to record manual check-in.')
      toast.error('Check-in failed', parsed.message)
    } finally {
      setBusyRegId(null)
    }
  }

  const handleExportCsv = () => {
    if (attendees.length === 0) return
    const headers = ['Full Name', 'Reg No', 'Department', 'Email', 'Registered At', 'Attended', 'Method', 'Checked In At']
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`
    const rows = attendees.map((a) =>
      [
        a.full_name,
        a.reg_no || '',
        a.department || '',
        a.email,
        a.registered_at,
        Number(a.is_attended) === 1 ? 'Yes' : 'No',
        a.checkin_method || '',
        a.checked_in_at || '',
      ]
        .map(escapeCell)
        .join(',')
    )
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `event-${id}-roster.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const isCancelled = eventInfo?.status === 'cancelled'
  const attendanceRate =
    summary && summary.registered_count > 0
      ? Math.round((summary.attended_count / summary.registered_count) * 100)
      : 0

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/organizer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <HiOutlineArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Organizer Workspace</span>
          </Link>

          {eventInfo ? (
            <>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
                  {eventInfo.title}
                </h2>
                <StatusBadge status={eventInfo.status} />
              </div>
              <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
                {formatEventDate(eventInfo.event_date, true)} &bull;{' '}
                {formatTimeRange(eventInfo.start_time, eventInfo.end_time)} &bull;{' '}
                {eventInfo.venue}
              </p>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="primary"
            size="md"
            leftIcon={HiOutlineQrCode}
            disabled={loading || isCancelled || Boolean(errorMsg)}
            onClick={() => setScannerOpen(true)}
          >
            Launch QR Scanner
          </Button>

          <Button
            variant="success"
            size="md"
            leftIcon={HiOutlineAcademicCap}
            disabled={loading || isCancelled || Boolean(errorMsg)}
            onClick={handleOpenIssueDialog}
          >
            {eventInfo?.certificates_issued === 1
              ? 'Sync Missing Certificates'
              : 'Complete Event & Issue Certificates'}
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      {summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiStatCard
            label="Registered Seats"
            value={`${summary.registered_count} / ${summary.max_seats}`}
            subtitle={`${summary.seats_left} seats remaining`}
            icon={HiOutlineUsers}
            tone="indigo"
          />
          <KpiStatCard
            label="Verified Check-Ins"
            value={summary.attended_count}
            subtitle={`${summary.registered_count - summary.attended_count} pending arrival`}
            icon={HiOutlineCheckBadge}
            tone="emerald"
          />
          <KpiStatCard
            label="Attendance Conversion"
            value={`${attendanceRate}%`}
            subtitle="Verified gate check-in rate"
            icon={HiOutlineQrCode}
            tone="amber"
          />
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SkeletonCard variant="kpi" count={3} />
        </div>
      ) : null}

      {/* Roster Search & Filter Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            <HiOutlineMagnifyingGlass className="w-4 h-4" aria-hidden="true" />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search attendee by name, registration number, or email..."
            aria-label="Search attendees"
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-800/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Filter attendees by check-in status"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            {ATTENDANCE_FILTERS.map((tab) => {
              const active = attendance === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAttendance(tab.value)}
                  className={[
                    'min-h-[36px] px-3 rounded-md text-xs font-medium transition-colors',
                    active
                      ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900 border border-transparent',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <Button
            variant="secondary"
            size="md"
            leftIcon={HiOutlineArrowDownTray}
            disabled={attendees.length === 0}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        </div>
      </section>

      {/* Roster Table / Mobile Cards */}
      {loading ? (
        <SkeletonCard variant="table" count={5} />
      ) : errorMsg ? (
        <EmptyState
          icon={HiOutlineExclamationTriangle}
          title="Unable to load attendee roster"
          description={errorMsg}
          actionLabel="Retry"
          onAction={() => loadRoster(false)}
        />
      ) : attendees.length === 0 ? (
        <EmptyState
          icon={HiOutlineUsers}
          title={
            search || attendance !== 'all'
              ? 'No matching attendees found'
              : 'No participants registered yet'
          }
          description={
            search || attendance !== 'all'
              ? 'Try clearing the search query or switching the attendance status filter.'
              : 'Once students book seats for this event, they will appear in this live roster.'
          }
          actionLabel={search || attendance !== 'all' ? 'Reset Filters' : ''}
          onAction={
            search || attendance !== 'all'
              ? () => {
                  setSearch('')
                  setAttendance('all')
                }
              : null
          }
        />
      ) : (
        <AttendeeRosterList
          attendees={attendees}
          busyRegId={busyRegId}
          disabled={isCancelled}
          onManualCheckIn={handleManualCheckIn}
        />
      )}

      {/* Lazy-Loaded QR Gate Check-In Scanner Modal */}
      {scannerOpen ? (
        <Suspense fallback={null}>
          <QrScannerModal
            isOpen={scannerOpen}
            onClose={() => setScannerOpen(false)}
            eventId={Number(id)}
            eventTitle={eventInfo?.title || ''}
            onCheckInSuccess={() => loadRoster(true)}
          />
        </Suspense>
      ) : null}

      {/* Complete Event & Idempotent Certificate Issuance Dialog */}
      <ConfirmDialog
        isOpen={issueDialogOpen}
        onClose={() => setIssueDialogOpen(false)}
        onConfirm={handleConfirmIssueCertificates}
        isLoading={issuing}
        variant="success"
        title="Complete Event & Issue Certificates"
        description="Mark this event as completed and generate unique verifiable certificate UIDs. Existing certificates are preserved idempotently."
        confirmLabel="Issue Certificates"
      >
        <div className="space-y-2.5 pt-1">
          <label
            className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
              issueMode === 'attended_only'
                ? 'border-indigo-300 bg-indigo-50/70'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="cert_issue_mode"
              value="attended_only"
              checked={issueMode === 'attended_only'}
              onChange={() => setIssueMode('attended_only')}
              className="mt-1 text-indigo-800 focus:ring-indigo-800"
            />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">
                Attended Only ({summary?.attended_count ?? 0} verified)
              </p>
              <p className="text-slate-600 mt-0.5">
                Issue certificates strictly to students checked in via QR scan or manual override.
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
              issueMode === 'all_registered'
                ? 'border-indigo-300 bg-indigo-50/70'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <input
              type="radio"
              name="cert_issue_mode"
              value="all_registered"
              checked={issueMode === 'all_registered'}
              onChange={() => setIssueMode('all_registered')}
              className="mt-1 text-indigo-800 focus:ring-indigo-800"
            />
            <div className="text-xs">
              <p className="font-semibold text-slate-900">
                All Registered ({summary?.registered_count ?? 0} total)
              </p>
              <p className="text-slate-600 mt-0.5">
                Issue certificates to every participant registered for this event.
              </p>
            </div>
          </label>
        </div>
      </ConfirmDialog>
    </div>
  )
}

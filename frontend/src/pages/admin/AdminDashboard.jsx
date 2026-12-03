import { useCallback, useEffect, useState } from 'react'
import {
  HiOutlineAcademicCap,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineCheckBadge,
  HiOutlineClipboardDocumentList,
  HiOutlineNoSymbol,
  HiOutlineUsers,
} from 'react-icons/hi2'
import { getAnalytics, getUsers, updateUserRole } from '../../api/adminService'
import { extractApiError } from '../../api/axiosClient'
import { getEvents, updateEventStatus } from '../../api/eventService'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useDebounce from '../../hooks/useDebounce'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import { formatDateTime } from '../../utils/formatters'
import RevokeCertModal from '../../components/admin/RevokeCertModal'
import UserGovernanceTable from '../../components/admin/UserGovernanceTable'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import KpiStatCard from '../../components/common/KpiStatCard'
import SkeletonCard from '../../components/common/SkeletonCard'
import EventFormModal from '../../components/events/EventFormModal'
import OrganizerEventList from '../../components/events/OrganizerEventList'

export default function AdminDashboard() {
  useDocumentTitle('Super Admin Governance')

  const { user } = useAuth()
  const toast = useToast()

  const [activeTab, setActiveTab] = useState('users') // users | events | audit
  const [analytics, setAnalytics] = useState(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(true)

  // Users state
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [userSearch, setUserSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const debouncedUserSearch = useDebounce(userSearch, 300)
  const [busyUserId, setBusyUserId] = useState(null)

  // Events oversight state
  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [busyEventId, setBusyEventId] = useState(null)

  // Certificate revocation modal
  const [revokeModalOpen, setRevokeModalOpen] = useState(false)

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true)
    try {
      const res = await getAnalytics()
      setAnalytics(res?.data || null)
    } catch (error) {
      toast.error('Analytics error', extractApiError(error).message)
    } finally {
      setAnalyticsLoading(false)
    }
  }, [toast])

  const loadUsers = useCallback(async () => {
    setUsersLoading(true)
    try {
      const res = await getUsers({ role: roleFilter, search: debouncedUserSearch })
      setUsers(res?.data?.users || [])
    } catch (error) {
      toast.error('Unable to load users', extractApiError(error).message)
    } finally {
      setUsersLoading(false)
    }
  }, [roleFilter, debouncedUserSearch, toast])

  const loadAllEvents = useCallback(async () => {
    setEventsLoading(true)
    try {
      const res = await getEvents()
      setEvents(res?.data?.events || [])
    } catch (error) {
      toast.error('Unable to load events', extractApiError(error).message)
    } finally {
      setEventsLoading(false)
    }
  }, [toast])

  useEffect(() => {
    loadAnalytics()
  }, [loadAnalytics])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  useEffect(() => {
    if (activeTab === 'events') {
      loadAllEvents()
    }
  }, [activeTab, loadAllEvents])

  const handleUpdateUser = async (targetUser, payload) => {
    setBusyUserId(targetUser.user_id)
    try {
      await updateUserRole(targetUser.user_id, payload)
      toast.success('Governance updated', `Updated permissions for ${targetUser.full_name}.`)
      await Promise.all([loadUsers(), loadAnalytics()])
    } catch (error) {
      toast.error('Update failed', extractApiError(error).message)
    } finally {
      setBusyUserId(null)
    }
  }

  const handleStartCheckIn = async (ev) => {
    setBusyEventId(ev.event_id)
    try {
      await updateEventStatus(ev.event_id, 'ongoing')
      toast.success('Status updated', `"${ev.title}" is now ongoing.`)
      await loadAllEvents()
    } catch (error) {
      toast.error('Status update failed', extractApiError(error).message)
    } finally {
      setBusyEventId(null)
    }
  }

  const handleCancelEvent = async () => {
    if (!cancelTarget) return
    setBusyEventId(cancelTarget.event_id)
    try {
      await updateEventStatus(cancelTarget.event_id, 'cancelled')
      toast.warning('Event cancelled', `"${cancelTarget.title}" cancelled and logged.`)
      setCancelTarget(null)
      await Promise.all([loadAllEvents(), loadAnalytics()])
    } catch (error) {
      toast.error('Cancellation failed', extractApiError(error).message)
    } finally {
      setBusyEventId(null)
    }
  }

  const kpis = analytics?.kpis
  const departments = analytics?.top_departments || []
  const auditLogs = analytics?.recent_audit_logs || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Directorate Governance Console
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Monitor campus participation metrics, govern user roles, oversee events, and audit
            credentials.
          </p>
        </div>

        <Button
          variant="danger"
          leftIcon={HiOutlineNoSymbol}
          onClick={() => setRevokeModalOpen(true)}
        >
          Revoke Certificate
        </Button>
      </div>

      {/* Campus KPI Strip */}
      {analyticsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard variant="kpi" count={4} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiStatCard
            label="Total Campus Events"
            value={kpis?.total_events ?? 0}
            subtitle="Across all departments"
            icon={HiOutlineCalendarDays}
            tone="indigo"
          />
          <KpiStatCard
            label="Total Registrations"
            value={kpis?.total_registrations ?? 0}
            subtitle={`${kpis?.total_participants ?? 0} registered students`}
            icon={HiOutlineUsers}
            tone="slate"
          />
          <KpiStatCard
            label="Attendance Rate"
            value={`${kpis?.attendance_rate ?? 0}%`}
            subtitle={`${kpis?.total_attended ?? 0} verified gate check-ins`}
            icon={HiOutlineCheckBadge}
            tone="emerald"
          />
          <KpiStatCard
            label="Valid Certificates"
            value={kpis?.certificates_issued ?? 0}
            subtitle={`${kpis?.certificates_revoked ?? 0} revoked credentials`}
            icon={HiOutlineAcademicCap}
            tone="amber"
          />
        </div>
      )}

      {/* Workspace Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Admin governance modules"
        className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 overflow-x-auto max-w-full"
      >
        {[
          { key: 'users', label: 'User Governance', Icon: HiOutlineUsers },
          { key: 'events', label: 'All Events Oversight', Icon: HiOutlineCalendarDays },
          { key: 'audit', label: 'Departments & Audit Trail', Icon: HiOutlineClipboardDocumentList },
        ].map(({ key, label, Icon }) => {
          const active = activeTab === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(key)}
              className={[
                'min-h-[40px] inline-flex items-center gap-2 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
                active
                  ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 border border-transparent',
              ].join(' ')}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'users' ? (
        <UserGovernanceTable
          users={users}
          loading={usersLoading}
          currentAdminId={user?.user_id}
          search={userSearch}
          onSearchChange={setUserSearch}
          roleFilter={roleFilter}
          onRoleFilterChange={setRoleFilter}
          busyUserId={busyUserId}
          onUpdateUser={handleUpdateUser}
        />
      ) : activeTab === 'events' ? (
        eventsLoading ? (
          <SkeletonCard variant="table" count={5} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={HiOutlineCalendarDays}
            title="No campus events yet"
            description="Published events across all university societies will appear here for oversight."
          />
        ) : (
          <OrganizerEventList
            events={events}
            busyEventId={busyEventId}
            onEdit={(ev) => {
              setEditingEvent(ev)
              setEventModalOpen(true)
            }}
            onStartCheckIn={handleStartCheckIn}
            onRequestCancel={setCancelTarget}
          />
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Departments Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HiOutlineChartBar className="w-5 h-5 text-indigo-800" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">
                Top Participating Departments
              </h3>
            </div>

            {departments.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No participation data recorded yet.
              </p>
            ) : (
              <div className="space-y-3.5">
                {departments.map((dept) => {
                  const conv =
                    dept.registrations > 0
                      ? Math.round((dept.attended / dept.registrations) * 100)
                      : 0
                  return (
                    <div key={dept.department} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-900">{dept.department}</span>
                        <span className="text-slate-600 tabular-nums">
                          {dept.attended} / {dept.registrations} attended ({conv}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-800"
                          style={{ width: `${conv}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Recent Audit Trail Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <HiOutlineClipboardDocumentList className="w-5 h-5 text-indigo-800" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">Recent Governance Audit Trail</h3>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                Sensitive governance mutations will be logged here immutably.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 max-h-96 overflow-y-auto">
                {auditLogs.map((log) => (
                  <li key={log.log_id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                        {log.action_type}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatDateTime(log.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">
                      <strong className="font-medium text-slate-900">{log.actor_name}</strong>{' '}
                      modified <span className="font-mono">{log.target_table}#{log.target_id}</span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Modals */}
      <RevokeCertModal
        isOpen={revokeModalOpen}
        onClose={() => setRevokeModalOpen(false)}
        onRevoked={loadAnalytics}
      />

      <EventFormModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        initialEvent={editingEvent}
        onSaved={() => {
          loadAllEvents()
          loadAnalytics()
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelEvent}
        variant="danger"
        title="Cancel Campus Event"
        description={
          cancelTarget
            ? `Administratively cancel "${cancelTarget.title}"? Registrations, check-ins, and certification will be halted.`
            : ''
        }
        confirmLabel="Confirm Cancellation"
        isLoading={Boolean(cancelTarget && busyEventId === cancelTarget.event_id)}
      />
    </div>
  )
}

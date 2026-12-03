import { useCallback, useEffect, useState } from 'react'
import {
  HiOutlineAcademicCap,
  HiOutlineBuildingOffice2,
  HiOutlineExclamationTriangle,
  HiOutlineTicket,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { getMyCertificates } from '../../api/certificateService'
import { cancelRegistration, getMyTickets } from '../../api/ticketService'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import CertificateCard from '../../components/certificates/CertificateCard'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import EmptyState from '../../components/common/EmptyState'
import SkeletonCard from '../../components/common/SkeletonCard'
import StatusBadge from '../../components/common/StatusBadge'
import DigitalPassCard from '../../components/tickets/DigitalPassCard'

export default function ParticipantDashboard() {
  useDocumentTitle('My Passes & Certificates')

  const { user } = useAuth()
  const toast = useToast()

  const [activeTab, setActiveTab] = useState('passes') // 'passes' | 'certificates'
  const [tickets, setTickets] = useState([])
  const [certificates, setCertificates] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancellingId, setCancellingId] = useState(null)

  const loadDashboardData = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const [ticketsRes, certsRes] = await Promise.all([
        getMyTickets(),
        getMyCertificates(),
      ])
      setTickets(ticketsRes?.data?.tickets || [])
      setCertificates(certsRes?.data?.certificates || [])
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to load your passes and certificates.')
      setErrorMsg(parsed.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboardData()
  }, [loadDashboardData])

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return
    setCancellingId(cancelTarget.reg_id)
    try {
      await cancelRegistration(cancelTarget.event_id)
      toast.info(
        'Registration cancelled',
        `Your seat for "${cancelTarget.event_title}" has been released.`
      )
      setCancelTarget(null)
      await loadDashboardData()
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to cancel registration.')
      toast.error('Cancellation failed', parsed.message)
      setCancelTarget(null)
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Student Identity Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              {user?.full_name}
            </h1>
            {user?.reg_no ? (
              <span className="inline-flex rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-indigo-800">
                {user.reg_no}
              </span>
            ) : null}
            <StatusBadge status={user?.role} showIcon={false} />
          </div>
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <HiOutlineBuildingOffice2 className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <span>{user?.department || user?.email}</span>
          </p>
        </div>

        {/* Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label="Participant sections"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'passes'}
            onClick={() => setActiveTab('passes')}
            className={[
              'min-h-[40px] inline-flex items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors tabular-nums',
              activeTab === 'passes'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 border border-transparent',
            ].join(' ')}
          >
            <HiOutlineTicket className="w-4 h-4" aria-hidden="true" />
            <span>My Digital Passes ({tickets.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'certificates'}
            onClick={() => setActiveTab('certificates')}
            className={[
              'min-h-[40px] inline-flex items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors tabular-nums',
              activeTab === 'certificates'
                ? 'bg-white text-slate-900 shadow-sm border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900 border border-transparent',
            ].join(' ')}
          >
            <HiOutlineAcademicCap className="w-4 h-4" aria-hidden="true" />
            <span>My Certificates ({certificates.length})</span>
          </button>
        </div>
      </section>

      {/* Tab Content */}
      {loading ? (
        <div className="space-y-4">
          <SkeletonCard variant="pass" count={2} />
        </div>
      ) : errorMsg ? (
        <EmptyState
          icon={HiOutlineExclamationTriangle}
          title="Unable to load dashboard"
          description={errorMsg}
          actionLabel="Retry"
          onAction={loadDashboardData}
        />
      ) : activeTab === 'passes' ? (
        tickets.length === 0 ? (
          <EmptyState
            icon={HiOutlineTicket}
            title="No tickets yet"
            description="Browse upcoming campus workshops, seminars, and hackathons to reserve your seat and generate a QR Digital Pass."
            actionLabel="Browse Upcoming Campus Events"
            actionTo="/"
          />
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket) => (
              <DigitalPassCard
                key={ticket.reg_id}
                ticket={ticket}
                cancelling={cancellingId === ticket.reg_id}
                onRequestCancel={setCancelTarget}
              />
            ))}
          </div>
        )
      ) : certificates.length === 0 ? (
        <EmptyState
          icon={HiOutlineAcademicCap}
          title="No certificates earned yet"
          description="Attend registered campus events and verify your QR pass at the venue gate. Official downloadable PDF certificates appear here once the organizer completes the event."
          actionLabel="Browse Campus Events"
          actionTo="/"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {certificates.map((cert) => (
            <CertificateCard key={cert.cert_id} certificate={cert} />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        variant="danger"
        title="Cancel Seat Registration"
        description={
          cancelTarget
            ? `Release your reserved seat for "${cancelTarget.event_title}"? Your current QR pass will be invalidated immediately.`
            : ''
        }
        confirmLabel="Cancel Seat"
        isLoading={Boolean(cancelTarget && cancellingId === cancelTarget.reg_id)}
      />
    </div>
  )
}

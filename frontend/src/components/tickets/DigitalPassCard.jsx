import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  HiOutlineArrowDownTray,
  HiOutlineCalendarDays,
  HiOutlineCheckBadge,
  HiOutlineClock,
  HiOutlineMapPin,
  HiOutlineXCircle,
} from 'react-icons/hi2'
import { useToast } from '../../context/ToastContext'
import { formatDateTime, formatEventDate, formatTimeRange } from '../../utils/formatters'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'

export default function DigitalPassCard({ ticket, onRequestCancel = null, cancelling = false }) {
  const passRef = useRef(null)
  const toast = useToast()
  const [downloading, setDownloading] = useState(false)

  const isCancelled = ticket.event_status === 'cancelled'
  const isAttended = Number(ticket.is_attended) === 1
  const truncatedCode = ticket.ticket_code
    ? `${ticket.ticket_code.slice(0, 10)}...${ticket.ticket_code.slice(-6)}`
    : ''

  const handleDownloadPng = async () => {
    if (isCancelled || !passRef.current) return
    setDownloading(true)
    try {
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(passRef.current, {
        scale: 2,
        backgroundColor: '#FFFFFF',
        useCORS: true,
        logging: false,
      })
      const link = document.createElement('a')
      link.download = `unievents-pass-${ticket.reg_id}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
      toast.success('Pass downloaded', 'Saved high-resolution Digital Event Pass as PNG.')
    } catch {
      toast.error('Download failed', 'Could not export Digital Pass image. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <article
      ref={passRef}
      className="grid grid-cols-1 md:grid-cols-3 rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Left Section: Event & Holder Details */}
      <div className="md:col-span-2 p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={isCancelled ? 'cancelled' : isAttended ? 'attended' : 'registered'}
              />
              <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {ticket.event_category}
              </span>
            </div>
            <span className="font-mono text-xs text-slate-400">
              PASS #{String(ticket.reg_id).padStart(5, '0')}
            </span>
          </div>

          <div>
            <h3 className="text-lg font-semibold text-slate-900 leading-snug">
              <Link
                to={`/events/${ticket.event_id}`}
                className="hover:text-indigo-800 transition-colors"
              >
                {ticket.event_title}
              </Link>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {ticket.organizer_department || ticket.organizer_name}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-slate-700 pt-1">
            <p className="flex items-center gap-2 tabular-nums">
              <HiOutlineCalendarDays className="w-4 h-4 text-indigo-800 shrink-0" aria-hidden="true" />
              <span>{formatEventDate(ticket.event_date, true)}</span>
            </p>
            <p className="flex items-center gap-2 tabular-nums">
              <HiOutlineClock className="w-4 h-4 text-indigo-800 shrink-0" aria-hidden="true" />
              <span>{formatTimeRange(ticket.start_time, ticket.end_time)}</span>
            </p>
            <p className="flex items-center gap-2 sm:col-span-2">
              <HiOutlineMapPin className="w-4 h-4 text-indigo-800 shrink-0" aria-hidden="true" />
              <span className="truncate">{ticket.event_venue}</span>
            </p>
          </div>
        </div>

        {/* Participant Identity Strip */}
        <div className="border-t border-slate-200 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Pass Holder</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {ticket.participant?.full_name}
              </span>
              {ticket.participant?.reg_no ? (
                <span className="inline-flex rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-800">
                  {ticket.participant.reg_no}
                </span>
              ) : null}
            </div>
            {isAttended && ticket.checked_in_at ? (
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-700 font-mono">
                <HiOutlineCheckBadge className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Checked in {formatDateTime(ticket.checked_in_at)}</span>
              </p>
            ) : null}
          </div>

          {ticket.can_cancel && onRequestCancel ? (
            <div data-html2canvas-ignore="true" className="shrink-0">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={HiOutlineXCircle}
                isLoading={cancelling}
                className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                onClick={() => onRequestCancel(ticket)}
              >
                Cancel Seat
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Right QR Stub with Perforated Divider */}
      <div className="md:col-span-1 relative border-t-2 md:border-t-0 md:border-l-2 border-dashed border-slate-200 bg-slate-50 p-5 sm:p-6 flex flex-col items-center justify-center gap-3">
        {/* Semicircular boarding-pass notches on desktop */}
        <span
          aria-hidden="true"
          className="hidden md:block absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-slate-50 border border-slate-200"
        />
        <span
          aria-hidden="true"
          className="hidden md:block absolute -bottom-2.5 -left-2.5 h-5 w-5 rounded-full bg-slate-50 border border-slate-200"
        />

        <div className="relative rounded-xl border border-slate-200 bg-white p-3">
          <div className={isCancelled ? 'opacity-25 select-none' : ''}>
            <QRCodeSVG
              value={ticket.ticket_code}
              size={140}
              level="M"
              fgColor="#0F172A"
              bgColor="#FFFFFF"
            />
          </div>

          {isCancelled ? (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="-rotate-12 rounded-md border border-rose-300 bg-rose-50/95 px-3 py-1 font-mono text-xs font-bold uppercase tracking-widest text-rose-700">
                Cancelled
              </span>
            </div>
          ) : null}
        </div>

        <p
          title={ticket.ticket_code}
          className="font-mono text-[11px] text-slate-500 tracking-tight text-center"
        >
          {truncatedCode}
        </p>

        <div data-html2canvas-ignore="true" className="w-full">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            leftIcon={HiOutlineArrowDownTray}
            disabled={isCancelled}
            isLoading={downloading}
            onClick={handleDownloadPng}
          >
            Download Pass (PNG)
          </Button>
        </div>
      </div>
    </article>
  )
}

import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  HiOutlineArrowDownTray,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineCalendarDays,
  HiOutlineClipboardDocument,
  HiOutlineNoSymbol,
  HiOutlineShieldCheck,
} from 'react-icons/hi2'
import { useToast } from '../../context/ToastContext'
import { formatDateTime, formatEventDate } from '../../utils/formatters'
import Button from '../common/Button'
import StatusBadge from '../common/StatusBadge'
import CertificateCanvas from './CertificateCanvas'

export default function CertificateCard({ certificate }) {
  const canvasRef = useRef(null)
  const toast = useToast()

  const [renderOffscreen, setRenderOffscreen] = useState(false)
  const [exporting, setExporting] = useState(false)

  const isRevoked = certificate.status === 'revoked'
  const verifyPath = `/verify?uid=${encodeURIComponent(certificate.certificate_uid)}`
  const fullVerifyUrl = `${window.location.origin}${verifyPath}`

  const handleCopyVerifyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullVerifyUrl)
      toast.success('Certificate link copied', `Verification URL for ${certificate.certificate_uid} copied.`)
    } catch {
      toast.info('Verification URL', fullVerifyUrl)
    }
  }

  const handleDownloadPdf = async () => {
    if (isRevoked) return
    setExporting(true)
    setRenderOffscreen(true)

    try {
      // Allow hidden off-screen A4 canvas & QR SVG to paint before capture
      await new Promise((resolve) => window.setTimeout(resolve, 120))

      if (!canvasRef.current) {
        throw new Error('Certificate template failed to mount.')
      }

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])

      const rendered = await html2canvas(canvasRef.current, {
        scale: 2,
        width: 1123,
        height: 794,
        backgroundColor: '#FFFFFF',
        useCORS: true,
        logging: false,
      })

      const imgData = rendered.toDataURL('image/png')
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [1123, 794],
        compress: true,
      })
      pdf.addImage(imgData, 'PNG', 0, 0, 1123, 794)
      pdf.save(`${certificate.certificate_uid}.pdf`)

      toast.success('Certificate downloaded', `${certificate.certificate_uid}.pdf saved.`)
    } catch {
      toast.error('PDF export failed', 'Unable to generate A4 certificate PDF. Please try again.')
    } finally {
      setExporting(false)
      setRenderOffscreen(false)
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={certificate.status} />
            <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {certificate.event?.category}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
            <HiOutlineShieldCheck className="w-3.5 h-3.5 text-indigo-800" aria-hidden="true" />
            {certificate.certificate_uid}
          </span>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-slate-900 leading-snug">
            {certificate.event?.title}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <HiOutlineCalendarDays className="w-4 h-4 text-slate-400" aria-hidden="true" />
              Event Date: {formatEventDate(certificate.event?.event_date, true)}
            </span>
            <span>&bull;</span>
            <span>Issued {formatDateTime(certificate.issued_at)}</span>
          </p>
        </div>

        {isRevoked ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          >
            <HiOutlineNoSymbol className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold">Credential Revoked</p>
              {certificate.revoked_reason ? (
                <p className="mt-0.5">{certificate.revoked_reason}</p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="border-t border-slate-200 pt-4 flex flex-wrap items-center gap-2.5">
        <Button
          variant="primary"
          size="sm"
          leftIcon={HiOutlineArrowDownTray}
          disabled={isRevoked}
          isLoading={exporting}
          onClick={handleDownloadPdf}
        >
          Download PDF
        </Button>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={HiOutlineClipboardDocument}
          onClick={handleCopyVerifyLink}
        >
          Copy Verify Link
        </Button>

        <Link to={verifyPath} className="ml-auto">
          <Button variant="ghost" size="sm" rightIcon={HiOutlineArrowTopRightOnSquare}>
            Verify Page
          </Button>
        </Link>
      </div>

      {/* Off-screen A4 Landscape Canvas (mounted only during PDF generation) */}
      {renderOffscreen ? (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}
        >
          <CertificateCanvas ref={canvasRef} certificate={certificate} />
        </div>
      ) : null}
    </article>
  )
}

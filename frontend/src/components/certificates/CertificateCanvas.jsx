import { forwardRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { HiOutlineAcademicCap } from 'react-icons/hi2'
import { formatDateTime, formatEventDate } from '../../utils/formatters'

const CertificateCanvas = forwardRef(function CertificateCanvas({ certificate }, ref) {
  if (!certificate) return null

  const verifyUrl = `${window.location.origin}/verify?uid=${encodeURIComponent(
    certificate.certificate_uid
  )}`

  return (
    <div
      ref={ref}
      style={{ width: '1123px', height: '794px' }}
      className="bg-white text-slate-900 p-10 box-border select-none"
    >
      {/* Outer Deep Indigo Institutional Frame */}
      <div className="h-full w-full border-[6px] border-indigo-800 p-3 box-border">
        {/* Inner Academic Hairline Frame */}
        <div className="h-full w-full border border-slate-300 px-14 py-10 flex flex-col justify-between relative bg-white">
          {/* Corner Accents */}
          <span
            aria-hidden="true"
            className="absolute top-3 left-3 h-5 w-5 border-t-2 border-l-2 border-indigo-800"
          />
          <span
            aria-hidden="true"
            className="absolute top-3 right-3 h-5 w-5 border-t-2 border-r-2 border-indigo-800"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-indigo-800"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 h-5 w-5 border-b-2 border-r-2 border-indigo-800"
          />

          {/* Top Institutional Header */}
          <div className="text-center space-y-2.5">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-800 text-white">
              <HiOutlineAcademicCap className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-indigo-800">
              UniEvents University Portal &bull; Directorate of Student Affairs
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-slate-900 uppercase">
              Certificate of Participation
            </h1>
            <div className="mx-auto h-0.5 w-28 bg-indigo-800" />
          </div>

          {/* Center Citation */}
          <div className="text-center space-y-4 px-8">
            <p className="text-sm uppercase tracking-[0.2em] text-slate-500">
              This officially certifies that
            </p>

            <div>
              <p className="text-4xl font-bold tracking-tight text-slate-900">
                {certificate.participant?.full_name}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                {certificate.participant?.reg_no ? (
                  <span className="font-mono font-semibold text-indigo-800 mr-2">
                    {certificate.participant.reg_no}
                  </span>
                ) : null}
                {certificate.participant?.department ? (
                  <span>&bull; Department of {certificate.participant.department}</span>
                ) : null}
              </p>
            </div>

            <p className="text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
              has actively participated in the campus{' '}
              <span className="font-medium text-slate-900">
                {certificate.event?.category || 'Event'}
              </span>
            </p>

            <div className="py-1">
              <p className="text-2xl font-semibold text-indigo-900">
                {certificate.event?.title}
              </p>
              <p className="mt-1.5 text-sm text-slate-600 tabular-nums">
                Held on{' '}
                <span className="font-medium text-slate-900">
                  {formatEventDate(certificate.event?.event_date, true)}
                </span>
                {certificate.event?.venue ? (
                  <>
                    {' '}
                    at <span className="font-medium text-slate-900">{certificate.event.venue}</span>
                  </>
                ) : null}
              </p>
            </div>
          </div>

          {/* Footer: Signature, Verification Metadata & Scannable QR */}
          <div className="grid grid-cols-3 items-end gap-6 pt-4 border-t border-slate-200">
            <div className="text-left space-y-1">
              <div className="h-8 border-b border-slate-300 w-56" />
              <p className="text-sm font-semibold text-slate-900 pt-1">
                {certificate.event?.organizer_name || 'Event Organizer'}
              </p>
              <p className="text-xs text-slate-500">
                {certificate.event?.organizer_department || 'Authorized Event Coordinator'}
              </p>
            </div>

            <div className="text-center space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                Official Verification ID
              </p>
              <p className="font-mono text-sm font-semibold text-slate-900">
                {certificate.certificate_uid}
              </p>
              <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                Issued {formatDateTime(certificate.issued_at)}
              </p>
            </div>

            <div className="flex flex-col items-end gap-1.5">
              <div className="rounded-lg border border-slate-200 bg-white p-2">
                <QRCodeSVG
                  value={verifyUrl}
                  size={92}
                  level="M"
                  fgColor="#0F172A"
                  bgColor="#FFFFFF"
                />
              </div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Scan to Verify
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})

export default CertificateCanvas

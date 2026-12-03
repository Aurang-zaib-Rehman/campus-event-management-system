import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  HiOutlineExclamationCircle,
  HiOutlineMagnifyingGlass,
  HiOutlineNoSymbol,
  HiOutlineShieldCheck,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { verifyCertificate } from '../../api/certificateService'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import { formatDateTime, formatEventDate } from '../../utils/formatters'
import Button from '../../components/common/Button'

export default function VerifyCert() {
  useDocumentTitle('Verify Certificate')

  const [searchParams, setSearchParams] = useSearchParams()
  const initialUid = searchParams.get('uid') || ''

  const [uidInput, setUidInput] = useState(initialUid)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null) // { state: 'valid'|'revoked'|'not_found', certificate?, message? }

  const performLookup = useCallback(async (rawUid) => {
    const cleanUid = String(rawUid || '').trim().toUpperCase()
    if (!cleanUid) return

    setLoading(true)
    setResult(null)
    try {
      const response = await verifyCertificate(cleanUid)
      const cert = response?.data?.certificate
      if (!cert) {
        setResult({ state: 'not_found', message: 'Certificate ID was not found.' })
      } else {
        setResult({
          state: cert.status === 'revoked' ? 'revoked' : 'valid',
          certificate: cert,
        })
      }
    } catch (error) {
      const parsed = extractApiError(error, 'Certificate ID was not found in university records.')
      setResult({
        state: 'not_found',
        message: parsed.message,
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const paramUid = searchParams.get('uid')
    if (paramUid) {
      setUidInput(paramUid)
      performLookup(paramUid)
    }
  }, [searchParams, performLookup])

  const handleSubmit = (event) => {
    event.preventDefault()
    const clean = uidInput.trim().toUpperCase()
    if (!clean) return
    setSearchParams({ uid: clean })
    performLookup(clean)
  }

  const cert = result?.certificate

  return (
    <div className="max-w-xl mx-auto py-8 sm:py-12 space-y-6">
      {/* Institutional Header */}
      <div className="text-center space-y-2">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800">
          <HiOutlineShieldCheck className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
          Official Credential Verification
        </h1>
        <p className="text-sm text-slate-600">
          Verify the authenticity of any UniEvents participation certificate using its unique
          verification ID.
        </p>
      </div>

      {/* Verification Search Bar */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
            <HiOutlineMagnifyingGlass className="w-4 h-4" aria-hidden="true" />
          </span>
          <input
            type="text"
            value={uidInput}
            onChange={(e) => setUidInput(e.target.value)}
            placeholder="Enter Certificate ID, e.g., CERT-2026-849201"
            aria-label="Certificate ID"
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 font-mono text-sm uppercase text-slate-900 placeholder:normal-case placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-800/15"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          isLoading={loading}
          disabled={!uidInput.trim()}
        >
          Verify
        </Button>
      </form>

      {/* Valid Credential Card */}
      {result?.state === 'valid' && cert ? (
        <section className="rounded-xl border border-emerald-200 bg-white overflow-hidden">
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-4 flex items-center gap-3 text-emerald-700">
            <HiOutlineShieldCheck className="w-6 h-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">VERIFIED &amp; AUTHENTIC</p>
              <p className="text-xs text-emerald-700/90 mt-0.5">
                This credential is valid and officially recorded by the university portal.
              </p>
            </div>
          </div>

          <dl className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Recipient Name</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{cert.participant?.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Registration No</dt>
              <dd className="mt-0.5 font-mono font-semibold text-indigo-800">
                {cert.participant?.reg_no || 'N/A'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Department</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {cert.participant?.department || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Certificate ID</dt>
              <dd className="mt-0.5 font-mono font-medium text-slate-900">{cert.certificate_uid}</dd>
            </div>
            <div className="sm:col-span-2 border-t border-slate-200 pt-4">
              <dt className="text-xs text-slate-500">Event Title</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">{cert.event?.title}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Event Date</dt>
              <dd className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {formatEventDate(cert.event?.event_date, true)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Issuing Organizer</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{cert.event?.organizer_name}</dd>
            </div>
            <div className="sm:col-span-2 border-t border-slate-200 pt-4">
              <dt className="text-xs text-slate-500">Official Issue Timestamp</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-700 tabular-nums">
                {formatDateTime(cert.issued_at)}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      {/* Revoked Credential Card */}
      {result?.state === 'revoked' && cert ? (
        <section className="rounded-xl border border-rose-200 bg-white overflow-hidden">
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-4 flex items-start gap-3 text-rose-700">
            <HiOutlineNoSymbol className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider">CREDENTIAL REVOKED</p>
              <p className="text-xs text-rose-700/90 mt-0.5">
                This certificate has been invalidated by University Administration and is no longer
                active.
              </p>
            </div>
          </div>

          <dl className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Certificate ID</dt>
              <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                {cert.certificate_uid}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Revoked At</dt>
              <dd className="mt-0.5 font-mono text-xs text-rose-700 tabular-nums">
                {formatDateTime(cert.revoked_at)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-500">Official Revocation Notice</dt>
              <dd className="mt-1 rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-800">
                {cert.revoked_reason || 'Revoked due to institutional verification policy.'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Original Recipient</dt>
              <dd className="mt-0.5 text-slate-700">{cert.participant?.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Event</dt>
              <dd className="mt-0.5 text-slate-700">{cert.event?.title}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      {/* Not Found State */}
      {result?.state === 'not_found' ? (
        <section
          role="alert"
          className="rounded-xl border border-slate-200 bg-white p-6 flex items-start gap-3.5"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-600">
            <HiOutlineExclamationCircle className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Certificate ID Not Found</h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              {result.message ||
                'No matching credential was found. Please verify the CERT-YYYY-XXXXXX identifier printed on the certificate.'}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  )
}

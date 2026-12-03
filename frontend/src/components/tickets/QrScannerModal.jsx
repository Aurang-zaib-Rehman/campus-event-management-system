import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import {
  HiOutlineCamera,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineQrCode,
  HiOutlineXCircle,
} from 'react-icons/hi2'
import { checkInAttendee } from '../../api/ticketService'
import { formatDateTime } from '../../utils/formatters'
import Button from '../common/Button'
import Modal from '../common/Modal'

const SCAN_COOLDOWN_MS = 2500

function playFeedbackTone(kind) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.type = 'sine'
    osc.frequency.value = kind === 'success' ? 880 : kind === 'duplicate' ? 440 : 280
    gain.gain.value = 0.08

    osc.start()
    osc.stop(ctx.currentTime + (kind === 'success' ? 0.14 : 0.22))
    osc.onended = () => {
      ctx.close().catch(() => {})
    }
  } catch {
    // Ignore audio restrictions on headless or muted devices
  }
}

export default function QrScannerModal({
  isOpen,
  onClose,
  eventId,
  eventTitle = '',
  onCheckInSuccess,
}) {
  const readerId = useId().replace(/:/g, '')
  const containerId = `qr-reader-${readerId}`

  const scannerRef = useRef(null)
  const busyRef = useRef(false)
  const lastScanRef = useRef({ code: '', at: 0 })

  const [cameraState, setCameraState] = useState('starting') // starting | active | error
  const [cameraError, setCameraError] = useState('')
  const [scanResult, setScanResult] = useState({ status: 'idle' })
  const [manualCode, setManualCode] = useState('')
  const [manualSubmitting, setManualSubmitting] = useState(false)

  const processTicketCode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim()
      if (!code) return

      const now = Date.now()
      if (
        busyRef.current ||
        (lastScanRef.current.code === code && now - lastScanRef.current.at < SCAN_COOLDOWN_MS)
      ) {
        return
      }

      busyRef.current = true
      lastScanRef.current = { code, at: now }

      try {
        const response = await checkInAttendee(eventId, { ticket_code: code })
        const data = response?.data || {}
        playFeedbackTone('success')
        setScanResult({
          status: 'success',
          participant: data.participant,
          checkedInAt: data.checked_in_at,
        })
        onCheckInSuccess?.(data)
      } catch (error) {
        const httpStatus = error?.response?.status
        const payload = error?.response?.data
        const data = payload?.data

        if (httpStatus === 409 && data?.already_checked_in) {
          playFeedbackTone('duplicate')
          setScanResult({
            status: 'duplicate',
            participant: data.participant,
            checkedInAt: data.checked_in_at,
            message: payload?.message || 'Participant is already checked in.',
          })
        } else {
          playFeedbackTone('invalid')
          setScanResult({
            status: 'invalid',
            message: payload?.message || 'Invalid ticket for this event.',
          })
        }
      } finally {
        window.setTimeout(() => {
          busyRef.current = false
        }, 900)
      }
    },
    [eventId, onCheckInSuccess]
  )

  useEffect(() => {
    if (!isOpen) return undefined

    let cancelled = false
    let started = false
    const scanner = new Html5Qrcode(containerId, { verbose: false })
    scannerRef.current = scanner

    const startCamera = async () => {
      setCameraState('starting')
      setCameraError('')
      setScanResult({ status: 'idle' })

      const config = {
        fps: 10,
        qrbox: { width: 220, height: 220 },
        aspectRatio: 1,
      }

      try {
        await scanner.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => {
            if (!cancelled) processTicketCode(decodedText)
          },
          () => {}
        )
        started = true
        if (!cancelled) setCameraState('active')
      } catch {
        // Fallback to first available camera (e.g., laptop webcam)
        try {
          const cameras = await Html5Qrcode.getCameras()
          if (!cancelled && cameras && cameras.length > 0) {
            await scanner.start(
              cameras[0].id,
              config,
              (decodedText) => {
                if (!cancelled) processTicketCode(decodedText)
              },
              () => {}
            )
            started = true
            if (!cancelled) setCameraState('active')
            return
          }
          throw new Error('No camera device detected.')
        } catch (err) {
          if (!cancelled) {
            setCameraState('error')
            setCameraError(
              err?.message ||
                'Camera access was denied or no camera is available. Use manual ticket entry below.'
            )
          }
        }
      }
    }

    // Wait a tick for modal DOM node to mount
    const initTimer = window.setTimeout(startCamera, 60)

    return () => {
      cancelled = true
      window.clearTimeout(initTimer)
      const activeScanner = scannerRef.current
      scannerRef.current = null
      if (activeScanner) {
        const stopPromise = started ? activeScanner.stop().catch(() => {}) : Promise.resolve()
        stopPromise.finally(() => {
          try {
            activeScanner.clear()
          } catch {
            // Ignore cleanup errors if DOM already unmounted
          }
        })
      }
    }
  }, [isOpen, containerId, processTicketCode])

  const handleManualSubmit = async (event) => {
    event.preventDefault()
    if (!manualCode.trim()) return
    setManualSubmitting(true)
    await processTicketCode(manualCode.trim())
    setManualCode('')
    setManualSubmitting(false)
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="QR Gate Check-In Scanner"
      subtitle={eventTitle ? `Scanning passes for ${eventTitle}` : 'Point camera at participant QR pass'}
      size="md"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close Scanner
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Camera Viewfinder Frame */}
        <div className="mx-auto max-w-md w-full rounded-xl border border-slate-800 bg-slate-950 overflow-hidden relative min-h-[260px] flex items-center justify-center">
          <div id={containerId} className="w-full" />

          {cameraState === 'starting' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-300 bg-slate-950/90 p-6 text-center">
              <HiOutlineCamera className="w-7 h-7 animate-pulse" aria-hidden="true" />
              <p className="text-sm font-medium">Initializing camera viewfinder...</p>
            </div>
          ) : null}

          {cameraState === 'error' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-200 bg-slate-950 p-6 text-center">
              <HiOutlineExclamationTriangle className="w-7 h-7 text-amber-400" aria-hidden="true" />
              <p className="text-sm font-semibold">Camera Unavailable</p>
              <p className="text-xs text-slate-400 max-w-xs">{cameraError}</p>
            </div>
          ) : null}
        </div>

        {/* Live Scan Status Banner */}
        {scanResult.status === 'idle' ? (
          <div
            role="status"
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 flex items-center gap-3 text-slate-700"
          >
            <HiOutlineQrCode className="w-5 h-5 text-indigo-800 shrink-0" aria-hidden="true" />
            <p className="text-sm font-medium">
              Point camera at participant&apos;s Digital Event Pass
            </p>
          </div>
        ) : null}

        {scanResult.status === 'success' ? (
          <div
            role="status"
            className="rounded-xl bg-emerald-600 text-white px-4 py-4 flex items-start gap-3"
          >
            <HiOutlineCheckCircle className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                CHECK-IN CONFIRMED
              </p>
              <p className="mt-0.5 text-base font-semibold truncate">
                {scanResult.participant?.full_name}
              </p>
              <p className="text-xs font-mono text-emerald-100">
                {scanResult.participant?.reg_no || scanResult.participant?.email}
                {scanResult.participant?.department ? ` • ${scanResult.participant.department}` : ''}
              </p>
            </div>
          </div>
        ) : null}

        {scanResult.status === 'duplicate' ? (
          <div
            role="alert"
            className="rounded-xl bg-amber-500 text-slate-950 px-4 py-4 flex items-start gap-3"
          >
            <HiOutlineExclamationTriangle className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider">
                ALREADY CHECKED IN
                {scanResult.checkedInAt ? ` AT ${formatDateTime(scanResult.checkedInAt)}` : ''}
              </p>
              <p className="mt-0.5 text-base font-semibold truncate">
                {scanResult.participant?.full_name}
              </p>
              <p className="text-xs font-mono text-slate-900/80">
                {scanResult.participant?.reg_no || scanResult.participant?.email}
              </p>
            </div>
          </div>
        ) : null}

        {scanResult.status === 'invalid' ? (
          <div
            role="alert"
            className="rounded-xl bg-rose-600 text-white px-4 py-4 flex items-start gap-3"
          >
            <HiOutlineXCircle className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-100">
                INVALID TICKET FOR THIS EVENT
              </p>
              <p className="mt-0.5 text-sm font-medium">{scanResult.message}</p>
            </div>
          </div>
        ) : null}

        {/* Hardware Barcode / Manual Token Fallback */}
        <form
          onSubmit={handleManualSubmit}
          className="border-t border-slate-200 pt-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Or enter / USB-scan 64-char ticket code..."
            aria-label="Manual ticket code"
            className="flex-1 min-h-[44px] rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-800/15"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={manualSubmitting}
            disabled={!manualCode.trim()}
          >
            Verify
          </Button>
        </form>
      </div>
    </Modal>
  )
}

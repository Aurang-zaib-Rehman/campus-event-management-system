import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import {
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlineInformationCircle,
  HiOutlineXCircle,
  HiOutlineXMark,
} from 'react-icons/hi2'

const ToastContext = createContext(null)

const TOAST_STYLES = {
  success: {
    container: 'bg-white border-emerald-200 text-slate-900',
    iconWrap: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    Icon: HiOutlineCheckCircle,
  },
  error: {
    container: 'bg-white border-rose-200 text-slate-900',
    iconWrap: 'text-rose-700 bg-rose-50 border-rose-200',
    Icon: HiOutlineXCircle,
  },
  warning: {
    container: 'bg-white border-amber-200 text-slate-900',
    iconWrap: 'text-amber-800 bg-amber-50 border-amber-200',
    Icon: HiOutlineExclamationTriangle,
  },
  info: {
    container: 'bg-white border-indigo-200 text-slate-900',
    iconWrap: 'text-indigo-800 bg-indigo-50 border-indigo-200',
    Icon: HiOutlineInformationCircle,
  },
}

let toastCounter = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const addToast = useCallback(
    ({ title, message = '', variant = 'info', duration = 4000 }) => {
      const id = ++toastCounter
      setToasts((prev) => [...prev, { id, title, message, variant }])

      if (duration > 0) {
        window.setTimeout(() => {
          dismissToast(id)
        }, duration)
      }

      return id
    },
    [dismissToast]
  )

  const api = useMemo(
    () => ({
      show: addToast,
      dismiss: dismissToast,
      success: (title, message = '') => addToast({ title, message, variant: 'success' }),
      error: (title, message = '') => addToast({ title, message, variant: 'error', duration: 5500 }),
      warning: (title, message = '') => addToast({ title, message, variant: 'warning', duration: 5000 }),
      info: (title, message = '') => addToast({ title, message, variant: 'info' }),
    }),
    [addToast, dismissToast]
  )

  return (
    <ToastContext.Provider value={api}>
      {children}

      {/* Strict z-70 toast notification layer per UI_DESIGN.md */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-70 flex flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((toast) => {
          const style = TOAST_STYLES[toast.variant] || TOAST_STYLES.info
          const { Icon } = style

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-sm transition-all ${style.container}`}
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${style.iconWrap}`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 leading-5">{toast.title}</p>
                {toast.message ? (
                  <p className="mt-0.5 text-xs text-slate-600 leading-4">{toast.message}</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-800"
              >
                <HiOutlineXMark className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider.')
  }
  return ctx
}

import { Link } from 'react-router-dom'
import {
  HiOutlineArrowLeft,
  HiOutlineExclamationTriangle,
  HiOutlineShieldCheck,
} from 'react-icons/hi2'
import useDocumentTitle from '../hooks/useDocumentTitle'
import Button from '../components/common/Button'

export default function NotFound() {
  useDocumentTitle('Page Not Found')

  return (
    <div className="max-w-lg mx-auto py-16 text-center">
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 flex flex-col items-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
          <HiOutlineExclamationTriangle className="w-6 h-6" aria-hidden="true" />
        </span>

        <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-indigo-800">
          Error 404
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-sm">
          The page you requested does not exist or may have been moved. Return to campus events or
          verify a certificate below.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to="/">
            <Button variant="primary" leftIcon={HiOutlineArrowLeft}>
              Browse Events
            </Button>
          </Link>
          <Link to="/verify">
            <Button variant="secondary" leftIcon={HiOutlineShieldCheck}>
              Verify Certificate
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}

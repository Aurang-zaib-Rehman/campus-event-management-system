import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRight,
  HiOutlineEnvelope,
  HiOutlineExclamationTriangle,
  HiOutlineLockClosed,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { getRoleHomePath, useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import Button from '../../components/common/Button'
import FormInput from '../../components/common/FormInput'

export default function Login() {
  useDocumentTitle('Sign In')

  const { login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  const isExpired = searchParams.get('expired') === '1'
  const [form, setForm] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    }
    if (formError) setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFieldErrors({})
    setFormError('')
    setSubmitting(true)

    try {
      const authenticatedUser = await login({
        email: form.email.trim(),
        password: form.password,
      })

      toast.success('Signed in', `Welcome back, ${authenticatedUser.full_name}.`)

      const fromPath = location.state?.from?.pathname
      const targetPath =
        fromPath && fromPath !== '/login' && fromPath !== '/register'
          ? fromPath
          : getRoleHomePath(authenticatedUser.role)

      navigate(targetPath, { replace: true })
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to sign in. Please check your credentials.')
      setFieldErrors(parsed.fieldErrors)
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setFormError(parsed.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-md mx-auto py-6 sm:py-10">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
            <HiOutlineAcademicCap className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Sign in to UniEvents
            </h1>
            <p className="text-xs text-slate-600">
              Access your passes, certificates, or organizer workspace.
            </p>
          </div>
        </div>

        {isExpired ? (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800"
          >
            <HiOutlineExclamationTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Your session has expired. Please sign in again to continue.</span>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700"
          >
            <HiOutlineExclamationTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <FormInput
            name="email"
            label="University Email"
            type="email"
            autoComplete="email"
            required
            icon={HiOutlineEnvelope}
            placeholder="student@unievents.edu.pk"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />

          <FormInput
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            icon={HiOutlineLockClosed}
            placeholder="Enter your password"
            value={form.password}
            onChange={handleChange}
            error={fieldErrors.password}
          />

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              isLoading={submitting}
              rightIcon={HiOutlineArrowRight}
            >
              Sign In
            </Button>
          </div>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
          New to campus events?{' '}
          <Link
            to="/register"
            className="font-medium text-indigo-800 hover:text-indigo-900 underline-offset-2 hover:underline"
          >
            Create a participant account
          </Link>
        </div>
      </div>
    </div>
  )
}

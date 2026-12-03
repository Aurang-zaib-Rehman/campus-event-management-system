import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  HiOutlineAcademicCap,
  HiOutlineArrowRight,
  HiOutlineBuildingOffice2,
  HiOutlineEnvelope,
  HiOutlineExclamationTriangle,
  HiOutlineIdentification,
  HiOutlineLockClosed,
  HiOutlineUser,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import Button from '../../components/common/Button'
import FormInput from '../../components/common/FormInput'

export default function Register() {
  useDocumentTitle('Create Account')

  const { register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    reg_no: '',
    department: '',
    password: '',
    confirm_password: '',
  })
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

    if (form.password !== form.confirm_password) {
      setFieldErrors({ confirm_password: 'Passwords do not match.' })
      return
    }

    setSubmitting(true)
    try {
      const createdUser = await register({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        reg_no: form.reg_no.trim().toUpperCase(),
        department: form.department.trim(),
        password: form.password,
      })

      toast.success('Account created', `Welcome to UniEvents, ${createdUser.full_name}.`)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      const parsed = extractApiError(error, 'Could not complete registration. Please check the form.')
      setFieldErrors(parsed.fieldErrors)
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setFormError(parsed.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-lg mx-auto py-6 sm:py-10">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
            <HiOutlineAcademicCap className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Create Participant Account
            </h1>
            <p className="text-xs text-slate-600">
              Register with your university credentials to book seats and earn verified certificates.
            </p>
          </div>
        </div>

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
            name="full_name"
            label="Full Name"
            autoComplete="name"
            required
            icon={HiOutlineUser}
            placeholder="Ali Khan"
            value={form.full_name}
            onChange={handleChange}
            error={fieldErrors.full_name}
          />

          <FormInput
            name="email"
            label="University Email"
            type="email"
            autoComplete="email"
            required
            icon={HiOutlineEnvelope}
            placeholder="ali.khan@unievents.edu.pk"
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              name="reg_no"
              label="Registration Number"
              required
              mono
              icon={HiOutlineIdentification}
              placeholder="23-CS-045"
              helperText="4-30 alphanumeric characters or hyphens."
              value={form.reg_no}
              onChange={handleChange}
              error={fieldErrors.reg_no}
            />

            <FormInput
              name="department"
              label="Department"
              required
              icon={HiOutlineBuildingOffice2}
              placeholder="Computer Science"
              value={form.department}
              onChange={handleChange}
              error={fieldErrors.department}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              name="password"
              label="Password"
              type="password"
              autoComplete="new-password"
              required
              icon={HiOutlineLockClosed}
              placeholder="Minimum 8 characters"
              helperText="At least 8 characters with 1 letter and 1 number."
              value={form.password}
              onChange={handleChange}
              error={fieldErrors.password}
            />

            <FormInput
              name="confirm_password"
              label="Confirm Password"
              type="password"
              autoComplete="new-password"
              required
              icon={HiOutlineLockClosed}
              placeholder="Re-enter password"
              value={form.confirm_password}
              onChange={handleChange}
              error={fieldErrors.confirm_password}
            />
          </div>

          <div className="pt-1">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              isLoading={submitting}
              rightIcon={HiOutlineArrowRight}
            >
              Create Account
            </Button>
          </div>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-indigo-800 hover:text-indigo-900 underline-offset-2 hover:underline"
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  )
}

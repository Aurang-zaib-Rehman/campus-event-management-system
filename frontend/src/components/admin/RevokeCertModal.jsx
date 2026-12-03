import { useState } from 'react'
import { HiOutlineExclamationTriangle, HiOutlineShieldCheck } from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import { revokeCertificate } from '../../api/certificateService'
import { useToast } from '../../context/ToastContext'
import Button from '../common/Button'
import FormInput from '../common/FormInput'
import Modal from '../common/Modal'

export default function RevokeCertModal({ isOpen, onClose, onRevoked }) {
  const toast = useToast()
  const [uid, setUid] = useState('')
  const [reason, setReason] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleClose = () => {
    if (submitting) return
    setUid('')
    setReason('')
    setFieldErrors({})
    setFormError('')
    onClose?.()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFieldErrors({})
    setFormError('')

    const cleanUid = uid.trim().toUpperCase()
    if (!cleanUid) {
      setFieldErrors({ certificate_uid: 'Certificate ID is required.' })
      return
    }

    setSubmitting(true)
    try {
      await revokeCertificate(cleanUid, reason.trim())
      toast.warning(
        'Certificate revoked',
        `${cleanUid} is now marked REVOKED on the public verification portal.`
      )
      onRevoked?.()
      handleClose()
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to revoke certificate.')
      setFieldErrors(parsed.fieldErrors)
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setFormError(parsed.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Revoke Official Certificate"
      subtitle="Permanently invalidate a fraudulent or erroneously issued credential."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="revoke-certificate-form"
            variant="danger"
            isLoading={submitting}
          >
            Revoke Certificate
          </Button>
        </>
      }
    >
      {formError ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
        >
          <HiOutlineExclamationTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form id="revoke-certificate-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormInput
          name="certificate_uid"
          label="Certificate ID"
          required
          mono
          icon={HiOutlineShieldCheck}
          placeholder="CERT-2026-849201"
          value={uid}
          onChange={(e) => {
            setUid(e.target.value)
            if (fieldErrors.certificate_uid) setFieldErrors((p) => ({ ...p, certificate_uid: '' }))
          }}
          error={fieldErrors.certificate_uid}
        />

        <FormInput
          name="reason"
          label="Official Revocation Reason"
          as="textarea"
          rows={3}
          required
          placeholder="Describe the verified grounds for invalidating this credential (logged to audit_logs)..."
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            if (fieldErrors.reason) setFieldErrors((p) => ({ ...p, reason: '' }))
          }}
          error={fieldErrors.reason}
        />
      </form>
    </Modal>
  )
}

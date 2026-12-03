import { useEffect, useRef, useState } from 'react'
import {
  HiOutlineExclamationTriangle,
  HiOutlinePhoto,
  HiOutlineTrash,
} from 'react-icons/hi2'
import { extractApiError } from '../../api/axiosClient'
import {
  CERT_POLICIES,
  createEvent,
  EVENT_CATEGORIES,
  updateEvent,
} from '../../api/eventService'
import { useToast } from '../../context/ToastContext'
import { toDateTimeLocalValue, toTimeInputValue } from '../../utils/formatters'
import Button from '../common/Button'
import FormInput from '../common/FormInput'
import Modal from '../common/Modal'

const MAX_BANNER_BYTES = 2 * 1024 * 1024 // 2MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function getInitialFormState(initialEvent) {
  if (initialEvent) {
    return {
      title: initialEvent.title || '',
      category: initialEvent.category || 'Workshop',
      venue: initialEvent.venue || '',
      event_date: initialEvent.event_date || '',
      start_time: toTimeInputValue(initialEvent.start_time),
      end_time: toTimeInputValue(initialEvent.end_time),
      reg_deadline: toDateTimeLocalValue(initialEvent.reg_deadline),
      max_seats: String(initialEvent.max_seats ?? 100),
      cert_policy: initialEvent.cert_policy || 'attended_only',
      description: initialEvent.description || '',
    }
  }

  return {
    title: '',
    category: 'Workshop',
    venue: '',
    event_date: '',
    start_time: '10:00',
    end_time: '13:00',
    reg_deadline: '',
    max_seats: '100',
    cert_policy: 'attended_only',
    description: '',
  }
}

export default function EventFormModal({ isOpen, onClose, initialEvent = null, onSaved }) {
  const isEditing = Boolean(initialEvent?.event_id)
  const toast = useToast()
  const fileInputRef = useRef(null)

  const [form, setForm] = useState(() => getInitialFormState(initialEvent))
  const [bannerFile, setBannerFile] = useState(null)
  const [bannerPreview, setBannerPreview] = useState(initialEvent?.banner_url || '')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setForm(getInitialFormState(initialEvent))
    setBannerFile(null)
    setBannerPreview(initialEvent?.banner_url || '')
    setFieldErrors({})
    setFormError('')
  }, [isOpen, initialEvent])

  useEffect(() => {
    return () => {
      if (bannerPreview && bannerPreview.startsWith('blob:')) {
        URL.revokeObjectURL(bannerPreview)
      }
    }
  }, [bannerPreview])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    }
    if (formError) setFormError('')
  }

  const handleBannerChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        banner: 'Only JPG, PNG, and WebP images are permitted.',
      }))
      event.target.value = ''
      return
    }

    if (file.size > MAX_BANNER_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        banner: 'Banner image must be 2 MB or smaller.',
      }))
      event.target.value = ''
      return
    }

    if (bannerPreview && bannerPreview.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreview)
    }

    setBannerFile(file)
    setBannerPreview(URL.createObjectURL(file))
    setFieldErrors((prev) => ({ ...prev, banner: '' }))
  }

  const clearSelectedBanner = () => {
    if (bannerPreview && bannerPreview.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreview)
    }
    setBannerFile(null)
    setBannerPreview(initialEvent?.banner_url || '')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFieldErrors({})
    setFormError('')
    setSubmitting(true)

    const payload = {
      title: form.title.trim(),
      category: form.category,
      venue: form.venue.trim(),
      event_date: form.event_date,
      start_time: form.start_time,
      end_time: form.end_time,
      reg_deadline: form.reg_deadline,
      max_seats: Number(form.max_seats),
      cert_policy: form.cert_policy,
      description: form.description.trim(),
      ...(bannerFile ? { banner: bannerFile } : {}),
    }

    try {
      const response = isEditing
        ? await updateEvent(initialEvent.event_id, payload)
        : await createEvent(payload)

      const savedEvent = response?.data?.event
      toast.success(
        isEditing ? 'Event updated' : 'Event created',
        `"${savedEvent?.title || payload.title}" has been saved.`
      )
      onSaved?.(savedEvent)
      onClose?.()
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to save event. Please review the form.')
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
      onClose={submitting ? undefined : onClose}
      title={isEditing ? 'Edit Campus Event' : 'Create Campus Event'}
      subtitle={
        isEditing
          ? 'Update schedule, venue, capacity, or banner image.'
          : 'Configure event details, seat cap, and certification policy.'
      }
      size="lg"
      closeOnBackdrop={!submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="unievents-event-form"
            variant="primary"
            isLoading={submitting}
          >
            {isEditing ? 'Save Changes' : 'Publish Event'}
          </Button>
        </>
      }
    >
      {formError ? (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-700"
        >
          <HiOutlineExclamationTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <form id="unievents-event-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormInput
          name="title"
          label="Event Title"
          required
          placeholder="Full-Stack Cloud Engineering Workshop"
          value={form.title}
          onChange={handleChange}
          error={fieldErrors.title}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            name="category"
            label="Category"
            as="select"
            required
            options={EVENT_CATEGORIES}
            value={form.category}
            onChange={handleChange}
            error={fieldErrors.category}
          />

          <FormInput
            name="venue"
            label="Venue"
            required
            placeholder="Main Auditorium, Academic Block B"
            value={form.venue}
            onChange={handleChange}
            error={fieldErrors.venue}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormInput
            name="event_date"
            label="Event Date"
            type="date"
            required
            value={form.event_date}
            onChange={handleChange}
            error={fieldErrors.event_date}
          />

          <FormInput
            name="start_time"
            label="Start Time"
            type="time"
            required
            value={form.start_time}
            onChange={handleChange}
            error={fieldErrors.start_time}
          />

          <FormInput
            name="end_time"
            label="End Time"
            type="time"
            required
            value={form.end_time}
            onChange={handleChange}
            error={fieldErrors.end_time}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormInput
            name="reg_deadline"
            label="Registration Deadline"
            type="datetime-local"
            required
            helperText="Must be on or before the event end time."
            value={form.reg_deadline}
            onChange={handleChange}
            error={fieldErrors.reg_deadline}
          />

          <FormInput
            name="max_seats"
            label="Maximum Seats"
            type="number"
            min={isEditing ? Math.max(1, Number(initialEvent?.registered_count || 1)) : 1}
            max={100000}
            required
            helperText={
              isEditing && initialEvent?.registered_count > 0
                ? `Cannot be lower than ${initialEvent.registered_count} current registrations.`
                : 'Enforced atomically under concurrent bookings.'
            }
            value={form.max_seats}
            onChange={handleChange}
            error={fieldErrors.max_seats}
          />
        </div>

        <FormInput
          name="cert_policy"
          label="Certificate Issuance Policy"
          as="select"
          required
          options={CERT_POLICIES}
          value={form.cert_policy}
          onChange={handleChange}
          error={fieldErrors.cert_policy}
        />

        <FormInput
          name="description"
          label="Event Description"
          as="textarea"
          rows={4}
          required
          placeholder="Outline the session agenda, prerequisites, speakers, and venue check-in instructions..."
          value={form.description}
          onChange={handleChange}
          error={fieldErrors.description}
        />

        {/* Banner Image Upload & Live Preview */}
        <div className="space-y-2">
          <label htmlFor="event-banner-upload" className="block text-sm font-medium text-slate-900">
            Event Banner Image <span className="text-xs font-normal text-slate-500">(Optional)</span>
          </label>

          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
            {bannerPreview ? (
              <div className="space-y-3">
                <div className="aspect-video w-full max-h-48 overflow-hidden rounded-lg border border-slate-200 bg-white">
                  <img
                    src={bannerPreview}
                    alt="Event banner preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 truncate">
                    {bannerFile ? bannerFile.name : 'Current event banner'}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={HiOutlinePhoto}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Replace Image
                    </Button>
                    {bannerFile ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={HiOutlineTrash}
                        onClick={clearSelectedBanner}
                      >
                        Reset
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500">
                    <HiOutlinePhoto className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="text-left">
                    <p className="text-sm font-medium text-slate-800">Upload 16:9 event banner</p>
                    <p className="text-xs text-slate-500">JPG, PNG, or WebP up to 2 MB</p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose Image
                </Button>
              </div>
            )}

            <input
              ref={fileInputRef}
              id="event-banner-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleBannerChange}
              className="sr-only"
            />
          </div>

          {fieldErrors.banner ? (
            <p role="alert" className="text-xs text-rose-700">
              {fieldErrors.banner}
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  )
}

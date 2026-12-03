import axiosClient from './axiosClient'

export const EVENT_CATEGORIES = [
  'Workshop',
  'Seminar',
  'Hackathon',
  'Cultural',
  'Competition',
]

export const EVENT_STATUSES = ['upcoming', 'ongoing', 'completed', 'cancelled']

export const CERT_POLICIES = [
  {
    value: 'attended_only',
    label: 'Attended Only (Verified QR or manual check-in required)',
  },
  {
    value: 'all_registered',
    label: 'All Registered Participants',
  },
]

function buildMultipartPayload(values, methodOverride = null) {
  const formData = new FormData()
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    if (key === 'banner') {
      if (value instanceof File) {
        formData.append('banner', value)
      }
      return
    }
    formData.append(key, String(value))
  })
  if (methodOverride) {
    formData.append('_method', methodOverride)
  }
  return formData
}

export async function getEvents(params = {}) {
  const cleanParams = {}
  if (params.category && params.category !== 'All') cleanParams.category = params.category
  if (params.status && params.status !== 'all') cleanParams.status = params.status
  if (params.search && params.search.trim() !== '') cleanParams.search = params.search.trim()
  if (params.mine) cleanParams.mine = '1'

  const { data } = await axiosClient.get('/events', { params: cleanParams })
  return data
}

export async function getEventById(eventId) {
  const { data } = await axiosClient.get(`/events/${eventId}`)
  return data
}

export async function createEvent(payload) {
  const hasFile = payload instanceof FormData || payload?.banner instanceof File
  if (hasFile) {
    const formData = payload instanceof FormData ? payload : buildMultipartPayload(payload)
    const { data } = await axiosClient.post('/events', formData)
    return data
  }

  const cleanJson = { ...payload }
  delete cleanJson.banner
  const { data } = await axiosClient.post('/events', cleanJson)
  return data
}

export async function updateEvent(eventId, payload) {
  const hasFile = payload instanceof FormData || payload?.banner instanceof File
  if (hasFile) {
    const formData =
      payload instanceof FormData
        ? payload
        : buildMultipartPayload(payload, 'PUT')
    if (payload instanceof FormData && !formData.has('_method')) {
      formData.append('_method', 'PUT')
    }
    const { data } = await axiosClient.post(`/events/${eventId}`, formData)
    return data
  }

  const cleanJson = { ...payload }
  delete cleanJson.banner
  const { data } = await axiosClient.put(`/events/${eventId}`, cleanJson)
  return data
}

export async function updateEventStatus(eventId, status) {
  const { data } = await axiosClient.patch(`/events/${eventId}/status`, { status })
  return data
}

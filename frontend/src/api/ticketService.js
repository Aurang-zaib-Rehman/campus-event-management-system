import axiosClient from './axiosClient'

export async function bookSeat(eventId) {
  const { data } = await axiosClient.post(`/events/${eventId}/register`)
  return data
}

export async function cancelRegistration(eventId) {
  const { data } = await axiosClient.delete(`/events/${eventId}/register`)
  return data
}

export async function getMyTickets() {
  const { data } = await axiosClient.get('/participant/tickets')
  return data
}

export async function getEventRoster(eventId, params = {}) {
  const cleanParams = {}
  if (params.search && params.search.trim() !== '') {
    cleanParams.search = params.search.trim()
  }
  if (params.attendance && params.attendance !== 'all') {
    cleanParams.attendance = params.attendance
  }

  const { data } = await axiosClient.get(`/events/${eventId}/roster`, {
    params: cleanParams,
  })
  return data
}

export async function checkInAttendee(eventId, payload) {
  const { data } = await axiosClient.post(`/events/${eventId}/checkin`, payload)
  return data
}

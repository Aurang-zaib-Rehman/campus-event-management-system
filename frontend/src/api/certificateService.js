import axiosClient from './axiosClient'

export async function issueCertificates(eventId, mode) {
  const { data } = await axiosClient.post(`/events/${eventId}/issue-certificates`, { mode })
  return data
}

export async function getMyCertificates() {
  const { data } = await axiosClient.get('/participant/certificates')
  return data
}

export async function verifyCertificate(uid) {
  const cleanUid = encodeURIComponent(String(uid || '').trim().toUpperCase())
  const { data } = await axiosClient.get(`/certificates/verify/${cleanUid}`)
  return data
}

export async function revokeCertificate(uid, reason) {
  const cleanUid = encodeURIComponent(String(uid || '').trim().toUpperCase())
  const { data } = await axiosClient.patch(`/admin/certificates/${cleanUid}/revoke`, { reason })
  return data
}

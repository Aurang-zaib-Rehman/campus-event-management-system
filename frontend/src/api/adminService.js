import axiosClient from './axiosClient'

export async function getUsers(params = {}) {
  const cleanParams = {}
  if (params.role && params.role !== 'all') cleanParams.role = params.role
  if (params.search && params.search.trim() !== '') cleanParams.search = params.search.trim()

  const { data } = await axiosClient.get('/admin/users', { params: cleanParams })
  return data
}

export async function updateUserRole(userId, payload) {
  const { data } = await axiosClient.patch(`/admin/users/${userId}/role`, payload)
  return data
}

export async function getAnalytics() {
  const { data } = await axiosClient.get('/admin/analytics')
  return data
}

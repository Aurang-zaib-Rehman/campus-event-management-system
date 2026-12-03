import axiosClient from './axiosClient'

export async function login(credentials) {
  const { data } = await axiosClient.post('/auth/login', credentials)
  return data
}

export async function register(payload) {
  const { data } = await axiosClient.post('/auth/register', payload)
  return data
}

export async function fetchCurrentUser() {
  const { data } = await axiosClient.get('/auth/me')
  return data
}

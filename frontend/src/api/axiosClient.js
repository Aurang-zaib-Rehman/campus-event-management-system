import axios from 'axios'

export const TOKEN_STORAGE_KEY = 'unievents_token'
export const USER_STORAGE_KEY = 'unievents_user'

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
})

axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const requestUrl = String(error?.config?.url || '')
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')

    if (status === 401 && !isAuthEndpoint) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      localStorage.removeItem(USER_STORAGE_KEY)
      window.dispatchEvent(new CustomEvent('unievents:auth-expired'))

      if (window.location.pathname !== '/login') {
        window.location.replace('/login?expired=1')
      }
    }

    return Promise.reject(error)
  }
)

/**
 * Normalize backend error envelopes ({ success, message, errors }) for UI forms and toasts.
 */
export function extractApiError(error, fallbackMessage = 'Something went wrong. Please try again.') {
  const responseData = error?.response?.data
  return {
    status: error?.response?.status ?? null,
    message: responseData?.message || error?.message || fallbackMessage,
    fieldErrors:
      responseData?.errors && typeof responseData.errors === 'object'
        ? responseData.errors
        : {},
  }
}

export default axiosClient

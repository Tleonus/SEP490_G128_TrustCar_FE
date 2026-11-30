import axios from 'axios'
import {
  getToken,
  saveToken,
  getRefreshToken,
  saveRefreshToken,
  clearToken,
  clearRefreshToken,
  clearUser,
} from '../utils/tokenStorage'
import { API_BASE_URL } from '../config/apiConfig'

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
})

// Single-flight refresh lock so parallel 401 requests share ONE /auth/refresh call
// instead of racing and wiping a freshly issued token.
let refreshPromise = null

async function refreshAccessToken() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null

  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/auth/refresh`, { refreshToken })
      .then((res) => {
        const data = res.data?.data ?? res.data
        const nextAccess = data?.accessToken || data?.token
        const nextRefresh = data?.refreshToken
        if (nextAccess) saveToken(nextAccess)
        if (nextRefresh) saveRefreshToken(nextRefresh)
        return nextAccess || null
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

function expireLocalSession() {
  clearToken()
  clearRefreshToken()
  clearUser()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('trustcar:auth-expired'))
  }
}

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const originalRequest = error.config
      const isAuthRequest = ['/auth/login', '/auth/refresh', '/auth/logout'].some((path) =>
        originalRequest?.url?.includes(path),
      )

      if (!isAuthRequest && !originalRequest?._retry) {
        originalRequest._retry = true
        const nextToken = await refreshAccessToken()
        if (nextToken) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`
          return api(originalRequest)
        }
        // Only clear session if the request actually required auth and refresh failed
        if (getToken() || getRefreshToken()) {
          expireLocalSession()
        } else {
          // Zombie state: user still in store while token already gone
          expireLocalSession()
        }
      }
    }
    return Promise.reject(error)
  },
)

export default api

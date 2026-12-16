import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { env } from '../config/env'
import { normalizeApiError } from '../errors/normalizeApiError'
import { ensureRequestScope } from './requestScope'

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean }
const authPaths = [
  '/auth/login',
  '/auth/register-restaurant',
  '/auth/registrations/',
  '/auth/refresh',
  '/auth/logout',
  '/auth/account-deletion/cancel',
]
const nonRefreshCodes = new Set([
  'FORBIDDEN',
  'SUBSCRIPTION_NOT_ACTIVE',
  'FEATURE_NOT_ENTITLED',
  'TENANT_ACCESS_DENIED',
  'INVALID_CREDENTIALS',
  'ACCOUNT_INACTIVE',
])

export const api = axios.create({
  baseURL: env.apiBaseUrl,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  ensureRequestScope(config)
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let accessToken: string | null = null
const tokenListeners = new Set<() => void>()
export const subscribeAccessToken = (listener: () => void) => {
  tokenListeners.add(listener)
  return () => {
    tokenListeners.delete(listener)
  }
}
export const getAccessToken = () => accessToken
export const setAccessToken = (token: string | null) => {
  if (accessToken === token) return
  accessToken = token
  tokenListeners.forEach((listener) => listener())
}

let refreshSingleFlight: Promise<string> | null = null
export function resetRefreshCoordinator() {
  refreshSingleFlight = null
}
export function refreshWithCoordinator(): Promise<string> {
  if (!refreshSingleFlight) {
    const flight = import('../../features/auth/store/authStore')
      .then(({ useAuthStore }) => useAuthStore.getState().refreshSession())
      .then((response) => response.accessToken)
      .finally(() => {
        if (refreshSingleFlight === flight) refreshSingleFlight = null
      })
    refreshSingleFlight = flight
  }
  return refreshSingleFlight
}

function isAuthenticationStyle403(error: AxiosError) {
  const normalized = normalizeApiError(error)
  return (
    error.response?.status === 403 &&
    !('code' in ((error.response?.data ?? {}) as object)) &&
    normalized.code.startsWith('HTTP_403')
  )
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetryConfig | undefined
  const path = config?.url ?? ''
  const normalized = normalizeApiError(error)
  const isAuthPath = authPaths.some((item) => path.includes(item))
  if (!isAuthPath && error.response?.status === 401 && normalized.code === 'ACCOUNT_INACTIVE') {
    await import('../../features/auth/store/authStore').then(({ useAuthStore }) => {
      useAuthStore.getState().clearSession()
    })
    return Promise.reject(error)
  }
  const shouldRefresh = Boolean(
    config &&
    !config._retry &&
    !isAuthPath &&
    (error.response?.status === 401 || isAuthenticationStyle403(error)) &&
    !nonRefreshCodes.has(normalized.code),
  )
  if (!shouldRefresh || !config) {
    if (!isAuthPath && config?._retry && error.response?.status === 401 && !nonRefreshCodes.has(normalized.code)) {
      await import('../../features/auth/store/authStore').then(({ useAuthStore }) => {
        if (useAuthStore.getState().status === 'authenticated') useAuthStore.getState().clearSession()
      })
    }
    return Promise.reject(error)
  }
  ensureRequestScope(config)
  config._retry = true
  try {
    const token = await refreshWithCoordinator()
    ensureRequestScope(config)
    config.headers.Authorization = `Bearer ${token}`
    return api(config)
  } catch (refreshError) {
    return Promise.reject(refreshError)
  }
})


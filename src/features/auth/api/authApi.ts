import { api } from '../../../shared/api/httpClient'
import { publicApi } from '../../../shared/api/publicHttpClient'
import type {
  AccountDeletionPreviewResponse,
  AccountDeletionRequest,
  AccountDeletionRequestResponse,
  AuthResponse,
  CancelAccountDeletionRequest,
  CancelAccountDeletionResponse,
  ChangePasswordRequest,
  CurrentEntitlement,
  LoginRequest,
  MeResponse,
  RegisterRestaurantRequest,
  RegistrationPendingResponse,
  SignUpResult,
} from '../../../shared/types/auth'

/**
 * The backend puts the refresh token in an HttpOnly cookie (and leaves it out of the JSON) when asked with this
 * header; credentials must be included so the cookie is stored and sent back.
 */
export const AUTH_TRANSPORT_HEADER = 'X-Auth-Transport'
/** Cloudflare Turnstile token, checked by the backend before it reads the registration body. */
export const CAPTCHA_TOKEN_HEADER = 'X-Captcha-Token'
const cookieTransport = { withCredentials: true, headers: { [AUTH_TRANSPORT_HEADER]: 'cookie' } }
const withCaptcha = (captchaToken?: string) =>
  captchaToken ? { ...cookieTransport, headers: { ...cookieTransport.headers, [CAPTCHA_TOKEN_HEADER]: captchaToken } } : cookieTransport

export const authApi = {
  login: (body: LoginRequest) => api.post<AuthResponse>('/auth/login', body, cookieTransport).then((response) => response.data),
  refresh: () => api.post<AuthResponse>('/auth/refresh', undefined, cookieTransport).then((response) => response.data),
  me: () => api.get<MeResponse>('/auth/me').then((response) => response.data),
  logout: () => api.post<void>('/auth/logout', undefined, cookieTransport).then((response) => response.data),
  /** 201 when the backend creates the account at once; 202 when it mailed a code (e-mail verification on). */
  registerRestaurant: (body: RegisterRestaurantRequest, captchaToken?: string) =>
    api
      .post<AuthResponse | RegistrationPendingResponse>('/auth/register-restaurant', body, withCaptcha(captchaToken))
      .then(
        (response): SignUpResult =>
          response.status === 202
            ? { kind: 'verification', pending: response.data as RegistrationPendingResponse }
            : { kind: 'registered', auth: response.data as AuthResponse },
      ),
  verifyRegistration: (registrationId: string, code: string) =>
    api
      .post<AuthResponse>(`/auth/registrations/${encodeURIComponent(registrationId)}/verify`, { code }, cookieTransport)
      .then((response) => response.data),
  resendRegistrationCode: (registrationId: string) =>
    api
      .post<RegistrationPendingResponse>(`/auth/registrations/${encodeURIComponent(registrationId)}/resend`)
      .then((response) => response.data),
  entitlements: () => api.get<CurrentEntitlement>('/me/entitlements').then((response) => response.data),
  getDeletionPreview: (signal?: AbortSignal) =>
    api.get<AccountDeletionPreviewResponse>('/auth/me/deletion-preview', { signal }).then((response) => response.data),
  requestAccountDeletion: (body: AccountDeletionRequest) => {
    const payload: AccountDeletionRequest = { currentPassword: body.currentPassword }
    if (body.confirmRestaurantDeletion !== undefined) {
      payload.confirmRestaurantDeletion = body.confirmRestaurantDeletion
    }
    const trimmedReason = body.reason?.trim()
    if (trimmedReason) {
      payload.reason = trimmedReason
    }
    return api
      .post<AccountDeletionRequestResponse>('/auth/me/deletion-request', payload, cookieTransport)
      .then((response) => response.data)
  },
  cancelAccountDeletion: (body: CancelAccountDeletionRequest) => {
    const payload: CancelAccountDeletionRequest = {
      email: body.email.trim().toLowerCase(),
      password: body.password,
    }
    return publicApi
      .post<CancelAccountDeletionResponse>('/auth/account-deletion/cancel', payload)
      .then((response) => response.data)
  },
  changePassword: (body: ChangePasswordRequest) => {
    const payload: ChangePasswordRequest = {
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      confirmNewPassword: body.confirmNewPassword,
    }
    return api.post<void>('/auth/me/change-password', payload, cookieTransport).then(() => undefined)
  },
}

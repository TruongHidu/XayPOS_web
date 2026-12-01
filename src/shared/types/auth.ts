import type { FeatureEntitlement } from './admin'

export type UserRole = 'SUPER_ADMIN' | 'OWNER' | 'MANAGER' | 'WAITER' | 'KITCHEN' | 'CASHIER'
export type TenantUserRole = Exclude<UserRole, 'SUPER_ADMIN'>
export type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated'
export type AccountDeletionScope = 'USER_ONLY' | 'RESTAURANT_AND_ALL_USERS'

export interface AuthUser {
  id: string
  restaurantId: string | null
  restaurantCode: string | null
  restaurantName: string | null
  name: string
  email: string
  phone: string | null
  role: UserRole
  permissions: string[]
}

export interface AuthResponse {
  accessToken: string
  /** Null for the web: the refresh token travels in an HttpOnly cookie. */
  refreshToken: string | null
  tokenType: 'Bearer'
  expiresIn: number
  user: AuthUser
}

export interface MeResponse extends AuthUser { lastLoginAt: string | null }
export interface LoginRequest { email: string; password: string; deviceInfo?: string }
export interface RegisterRestaurantRequest {
  restaurantCode: string; restaurantName: string; legalName?: string; phone?: string; address?: string
  timezone: string; currencyCode: string; ownerName: string; ownerEmail: string; ownerPhone?: string; password: string
}

/** Sign-up waiting for the 6-digit code mailed to the owner (HTTP 202). Same shape whether or not the e-mail exists. */
export interface RegistrationPendingResponse { registrationId: string; codeExpiresAt: string; resendAvailableAt: string }
/** 201: the account exists and the owner is logged in. 202: the e-mail must be confirmed with a code first. */
export type SignUpResult = { kind: 'registered'; auth: AuthResponse } | { kind: 'verification'; pending: RegistrationPendingResponse }

export interface AccountDeletionPreviewResponse {
  roleCode: TenantUserRole
  scope: AccountDeletionScope
  gracePeriodDays: number
  scheduledPurgeAtPreview: string
  willDeleteRestaurant: boolean
  requiresRestaurantConfirmation: boolean
  activeStaffCount: number
  hasActiveSubscription: boolean
  subscriptionEndAt: string | null
  pendingPurchaseCount: number
  openTableSessionCount: number
}

export interface AccountDeletionRequest {
  currentPassword: string
  confirmRestaurantDeletion?: boolean
  reason?: string
}

export interface AccountDeletionRequestResponse {
  requestId: string
  scope: AccountDeletionScope
  status: 'PENDING'
  requestedAt: string
  scheduledPurgeAt: string
}

export interface CancelAccountDeletionRequest {
  email: string
  password: string
}

export interface CancelAccountDeletionResponse {
  requestId: string
  scope: AccountDeletionScope
  status: 'CANCELLED'
  cancelledAt: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmNewPassword: string
}

export interface AccountDeletionPendingDetails {
  scope?: AccountDeletionScope
  scheduledPurgeAt?: string
}

export interface ApiErrorResponse {
  success: false
  code: string
  message: string
  fieldErrors: Record<string, string>
  timestamp: string
  details?: Record<string, unknown> | null
}

export interface NormalizedApiError {
  status?: number
  code: string
  message: string
  fieldErrors: Record<string, string>
  isNetworkError: boolean
  details?: Record<string, unknown> | null
  retryAfterSeconds?: number
}

export interface CurrentEntitlement { subscriptionId: string; packageCode: string; status: string; startAt: string; endAt: string; features: FeatureEntitlement[]; /** Staff seat limit of the active subscription; null or absent means unlimited. */ maxStaff?: number | null; packageName?: string | null }
export type EntitlementState = 'idle' | 'loading' | 'active' | 'inactive' | 'error'

export type { FeatureEntitlement, FeatureResponse, AdminPackageResponse as PackageResponse, SubscriptionResponse, SubscriptionStatus } from './admin'
export interface PageResponse<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }

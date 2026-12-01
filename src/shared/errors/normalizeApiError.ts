import axios from 'axios'
import type { AccountDeletionPendingDetails, AccountDeletionScope, NormalizedApiError } from '../types/auth'
import { subscriptionErrorMessages } from './subscriptionErrorMessages'

const messages: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  RESTAURANT_INACTIVE: 'Nhà hàng hiện không hoạt động. Vui lòng liên hệ quản trị viên.',
  INVALID_REFRESH_TOKEN: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  FEATURE_ALREADY_EXISTS: 'Mã chức năng đã tồn tại.',
  FEATURE_NOT_FOUND: 'Không tìm thấy chức năng.',
  FEATURE_DISABLED: 'Chức năng đang bị vô hiệu hóa.',
  INVALID_PACKAGE_LIMIT: 'Giới hạn nhân viên phải là số nguyên dương hoặc không giới hạn.',
  INVALID_FEATURE_LIMIT: 'Payload feature chứa limit không hợp lệ; kiểm tra mapper không gửi maxStaff trong feature.',
  DUPLICATE_PACKAGE_FEATURE: 'Danh sách feature bị trùng.',
  CONCURRENT_PACKAGE_UPDATE: 'Package vừa được cập nhật bởi người khác. Vui lòng tải lại dữ liệu.',
  PACKAGE_ALREADY_EXISTS: 'Mã gói đã tồn tại.',
  PACKAGE_NOT_FOUND: 'Không tìm thấy gói.',
  PACKAGE_INACTIVE: 'Gói đang ngừng hoạt động.',
  PACKAGE_FEATURE_ALREADY_EXISTS: 'Chức năng đã nằm trong gói.',
  PACKAGE_FEATURE_NOT_FOUND: 'Chức năng không thuộc gói.',
  RESTAURANT_NOT_FOUND: 'Không tìm thấy nhà hàng.',
  USER_NOT_FOUND: 'Không tìm thấy tài khoản trong nhà hàng này.',
  SUBSCRIPTION_NOT_FOUND: 'Không tìm thấy subscription trong nhà hàng này.',
  INVALID_SUBSCRIPTION_PERIOD: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
  INVALID_REQUEST_BODY: 'Dữ liệu gửi lên không đúng định dạng.',
  INTERNAL_ERROR: 'Máy chủ gặp lỗi, vui lòng thử lại.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  CAPTCHA_REQUIRED: 'Vui lòng xác nhận bạn không phải robot.',
  CAPTCHA_INVALID: 'Xác minh không thành công, vui lòng thử lại.',
  CAPTCHA_UNAVAILABLE: 'Chưa xác minh được lúc này, vui lòng thử lại sau ít phút.',
  TOO_MANY_REQUESTS: 'Bạn thao tác quá nhanh, vui lòng thử lại sau.',
  REGISTRATION_CODE_INVALID: 'Mã xác minh không đúng.',
  REGISTRATION_CODE_EXPIRED: 'Mã xác minh đã hết hạn. Hãy bấm "Gửi lại mã".',
  REGISTRATION_CODE_LOCKED: 'Bạn đã nhập sai quá nhiều lần. Hãy bấm "Gửi lại mã" để nhận mã mới.',
  REGISTRATION_NOT_FOUND: 'Lượt đăng ký đã hết hạn. Vui lòng đăng ký lại.',
  REGISTRATION_RESEND_TOO_SOON: 'Vui lòng chờ một chút trước khi gửi lại mã.',
  REGISTRATION_RESEND_LIMIT: 'Đã gửi quá nhiều mã cho lượt đăng ký này. Vui lòng đăng ký lại.',
  ACCOUNT_DELETION_PENDING: 'Tài khoản đang trong thời gian chờ xóa vĩnh viễn.',
  ACCOUNT_DELETION_ALREADY_PENDING: 'Tài khoản hoặc nhà hàng đã có yêu cầu xóa đang chờ xử lý.',
  ACCOUNT_DELETION_NOT_FOUND: 'Tài khoản hiện không có yêu cầu xóa nào đang chờ xử lý.',
  ACCOUNT_DELETION_GRACE_EXPIRED: 'Đã quá thời hạn 30 ngày ân hạn, không thể khôi phục tài khoản này.',
  RESTAURANT_DELETION_CONFIRMATION_REQUIRED: 'Vui lòng tích xác nhận xóa toàn bộ nhà hàng trước khi tiếp tục.',
  SUPER_ADMIN_DELETION_NOT_ALLOWED: 'Tài khoản quản trị hệ thống không thể tự xóa.',
  ACCOUNT_INACTIVE: 'Tài khoản đã bị vô hiệu hóa.',
  RESTAURANT_UNAVAILABLE: 'Nhà hàng không còn hoạt động hoặc đã bị xóa nên không thể khôi phục tài khoản.',
  STAFF_LIMIT_EXCEEDED:
    'Nhà hàng đã đạt giới hạn số nhân viên tối đa của gói hiện tại nên chưa thể khôi phục tài khoản. Vui lòng liên hệ chủ quán.',
  LOGIN_TEMPORARILY_LOCKED: 'Bạn đã nhập sai mật khẩu quá nhiều lần. Tài khoản tạm khóa trong ít phút.',
  PASSWORD_CONFIRMATION_MISMATCH: 'Mật khẩu xác nhận không khớp.',
  PASSWORD_UNCHANGED: 'Mật khẩu mới phải khác mật khẩu hiện tại.',
  ...subscriptionErrorMessages,
}

function parseRetryAfterSeconds(headers: unknown): number | undefined {
  if (!headers || typeof headers !== 'object') return undefined
  let raw: unknown
  if ('get' in headers && typeof (headers as { get?: unknown }).get === 'function') {
    raw = (headers as { get: (name: string) => unknown }).get('retry-after')
  }
  if (raw == null) {
    const record = headers as Record<string, unknown>
    raw = record['retry-after'] ?? record['Retry-After']
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.ceil(raw)
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10)
    return parsed > 0 ? parsed : undefined
  }
  const timestamp = Date.parse(trimmed)
  if (Number.isNaN(timestamp)) return undefined
  const deltaSeconds = Math.ceil((timestamp - Date.now()) / 1000)
  return deltaSeconds > 0 ? deltaSeconds : undefined
}

export function formatRetryAfterHint(seconds?: number): string | null {
  if (!seconds || seconds <= 0) return null
  if (seconds < 60) return `Vui lòng thử lại sau ${seconds} giây.`
  const minutes = Math.ceil(seconds / 60)
  return `Vui lòng thử lại sau ${minutes} phút.`
}

export function extractAccountDeletionPendingDetails(
  error: NormalizedApiError,
): AccountDeletionPendingDetails | null {
  const details = error.details
  if (!details || typeof details !== 'object') return null
  const scopeRaw = details.scope
  const scope: AccountDeletionScope | undefined =
    scopeRaw === 'USER_ONLY' || scopeRaw === 'RESTAURANT_AND_ALL_USERS' ? scopeRaw : undefined
  const scheduledPurgeAt = typeof details.scheduledPurgeAt === 'string' ? details.scheduledPurgeAt : undefined
  if (!scope && !scheduledPurgeAt) return null
  return { scope, scheduledPurgeAt }
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (!axios.isAxiosError(error)) {
    const code = error instanceof Error && error.message in messages ? error.message : 'UNKNOWN_ERROR'
    return {
      code,
      message: messages[code] ?? 'Đã xảy ra lỗi. Vui lòng thử lại.',
      fieldErrors: {},
      isNetworkError: false,
    }
  }
  if (!error.response)
    return {
      code: 'NETWORK_ERROR',
      message: 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối và thử lại.',
      fieldErrors: {},
      isNetworkError: true,
    }
  const retryAfterSeconds = parseRetryAfterSeconds(error.response.headers)
  const retryHint = formatRetryAfterHint(retryAfterSeconds)
  const data: unknown = error.response.data
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>
    const code = typeof record.code === 'string' ? record.code : `HTTP_${error.response.status}`
    const fieldErrors =
      typeof record.fieldErrors === 'object' && record.fieldErrors !== null
        ? (record.fieldErrors as Record<string, string>)
        : {}
    const details =
      typeof record.details === 'object' && record.details !== null && !Array.isArray(record.details)
        ? (record.details as Record<string, unknown>)
        : null
    const baseMessage =
      messages[code] ??
      (typeof record.message === 'string' && record.message !== 'Forbidden'
        ? record.message
        : 'Máy chủ không thể xử lý yêu cầu.')
    const message =
      retryHint && (error.response.status === 429 || code === 'TOO_MANY_REQUESTS' || code === 'LOGIN_TEMPORARILY_LOCKED')
        ? `${baseMessage} ${retryHint}`
        : baseMessage
    return {
      status: error.response.status,
      code,
      message,
      fieldErrors,
      isNetworkError: false,
      details,
      retryAfterSeconds,
    }
  }
  return {
    status: error.response.status,
    code: `HTTP_${error.response.status}`,
    message: retryHint && error.response.status === 429 ? `${messages.TOO_MANY_REQUESTS} ${retryHint}` : 'Máy chủ không thể xử lý yêu cầu.',
    fieldErrors: {},
    isNetworkError: false,
    retryAfterSeconds,
  }
}

export function errorCode(error: unknown): string {
  return normalizeApiError(error).code
}

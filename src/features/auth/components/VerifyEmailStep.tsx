import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import { authApi } from '../api/authApi'
import { useAuthStore } from '../store/authStore'
import { normalizeApiError } from '../../../shared/errors/normalizeApiError'
import type { RegistrationPendingResponse } from '../../../shared/types/auth'

/** Codes after which this sign-up cannot continue: the owner has to fill the form again. */
const RESTART_CODES = new Set(['REGISTRATION_NOT_FOUND', 'REGISTRATION_RESEND_LIMIT', 'EMAIL_EXISTS', 'RESTAURANT_CODE_EXISTS'])

interface VerifyEmailStepProps {
  email: string
  pending: RegistrationPendingResponse
  /** Back to the filled-in form, e.g. to fix a mistyped e-mail. */
  onBack: () => void
}

const retryAfterMs = (error: unknown) => {
  const header = axios.isAxiosError(error) ? Number(error.response?.headers?.['retry-after']) : NaN
  return Number.isFinite(header) && header > 0 ? header * 1000 : null
}

/** Second step of the sign-up: the 6-digit code mailed to the owner creates the account and logs in. */
export function VerifyEmailStep({ email, pending, onBack }: VerifyEmailStepProps) {
  const completeRegistration = useAuthStore((state) => state.completeRegistration)
  const [code, setCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mustRestart, setMustRestart] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [resendAt, setResendAt] = useState(() => Date.parse(pending.resendAvailableAt))
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000))

  const showError = (failure: unknown) => {
    const normalized = normalizeApiError(failure)
    setNotice(null)
    setError(normalized.message)
    setMustRestart(RESTART_CODES.has(normalized.code))
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (code.length !== 6 || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      // On success the store logs the owner in and the public route moves on to onboarding.
      await completeRegistration(pending.registrationId, code)
    } catch (failure) {
      showError(failure)
      setCode('')
    } finally {
      setSubmitting(false)
    }
  }

  const onResend = async () => {
    setResending(true)
    setError(null)
    try {
      const next = await authApi.resendRegistrationCode(pending.registrationId)
      setResendAt(Date.parse(next.resendAvailableAt))
      setNow(Date.now())
      setCode('')
      setNotice('Đã gửi mã mới. Mã cũ không còn dùng được.')
    } catch (failure) {
      const wait = retryAfterMs(failure)
      if (wait) {
        setResendAt(Date.now() + wait)
        setNow(Date.now())
      }
      showError(failure)
    } finally {
      setResending(false)
    }
  }

  return (
    <div>
      <p className="auth-description">
        Chúng tôi đã gửi mã gồm 6 chữ số tới <strong>{email}</strong>. Nhập mã để hoàn tất đăng ký. Mã có hiệu lực trong
        10 phút; nếu không thấy, hãy kiểm tra thư mục Spam.
      </p>
      {notice && (
        <div className="brand-alert" role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className="brand-alert brand-alert-error" role="alert">
          {error}
        </div>
      )}
      {mustRestart ? (
        <button className="brand-button brand-button-primary brand-button-block brand-button-large" type="button" onClick={onBack}>
          Đăng ký lại
        </button>
      ) : (
        <form onSubmit={(event) => void onSubmit(event)} noValidate>
          <div className="field">
            <label htmlFor="verificationCode">Mã xác minh</label>
            <input
              id="verificationCode"
              className="verification-code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
          <button
            className="brand-button brand-button-primary brand-button-block brand-button-large"
            type="submit"
            disabled={code.length !== 6 || submitting}
          >
            {submitting ? 'Đang xác minh…' : 'Xác nhận'}
          </button>
        </form>
      )}
      <p className="auth-switch">
        Không nhận được mã?{' '}
        <button className="brand-button brand-button-ghost" type="button" onClick={() => void onResend()} disabled={secondsLeft > 0 || resending || mustRestart}>
          {secondsLeft > 0 ? `Gửi lại sau ${secondsLeft} giây` : 'Gửi lại mã'}
        </button>
      </p>
      <p className="auth-switch">
        <button className="brand-button brand-button-ghost" type="button" onClick={onBack}>
          Sửa thông tin hoặc đổi email
        </button>
      </p>
    </div>
  )
}

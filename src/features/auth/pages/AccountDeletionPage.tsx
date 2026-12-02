import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LEGAL_CONFIG, parseLegalLang, type LegalLang } from '../../legal/legalConfig'
import { authApi } from '../api/authApi'
import { loginSchema, type LoginFormValues } from '../api/authSchemas'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordField } from '../components/PasswordField'
import { AccountDeletionFlow } from '../components/account-deletion/AccountDeletionFlow'
import { AccountDeletionSubmittedCard } from '../components/account-deletion/AccountDeletionSubmittedCard'
import { formatPendingDeletionMessage } from '../components/account-deletion/accountDeletionMessages'
import { useAuthStore } from '../store/authStore'
import { extractAccountDeletionPendingDetails, normalizeApiError } from '../../../shared/errors/normalizeApiError'
import { formatDateTimeVi } from '../../../shared/utils/adminFormatting'
import { roleLabel } from '../../../shared/utils/roleLabels'
import { defaultRouteForUser } from '../../../shared/utils/routing'
import type {
  AccountDeletionPendingDetails,
  AccountDeletionRequestResponse,
  AuthUser,
} from '../../../shared/types/auth'
import '../components/account-deletion/accountDeletion.css'

interface AccountDeletionRouteState {
  submittedResult?: AccountDeletionRequestResponse
  email?: string | null
}

interface PendingRecoveryState {
  email: string
  password: string
  details: AccountDeletionPendingDetails | null
}

export function AccountDeletionPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const policyLang: LegalLang = parseLegalLang(searchParams.get('lang'))
  const setPolicyLang = (next: LegalLang) => {
    const updated = new URLSearchParams(searchParams)
    updated.set('lang', next)
    setSearchParams(updated, { replace: true })
  }
  const routeState = (location.state as AccountDeletionRouteState | null) ?? null

  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const signIn = useAuthStore((state) => state.signIn)
  const signOut = useAuthStore((state) => state.signOut)
  const clearSession = useAuthStore((state) => state.clearSession)

  const [submitted, setSubmitted] = useState<{ result: AccountDeletionRequestResponse; email?: string | null } | null>(
    () => (routeState?.submittedResult ? { result: routeState.submittedResult, email: routeState.email } : null),
  )

  useEffect(() => {
    if (!submitted) return
    const state = useAuthStore.getState()
    if (state.user !== null || state.status === 'authenticated') {
      clearSession()
    }
  }, [submitted, clearSession])
  const [pendingRecovery, setPendingRecovery] = useState<PendingRecoveryState | null>(null)
  const [recoveredUser, setRecoveredUser] = useState<AuthUser | null>(null)
  const [recoveryBusy, setRecoveryBusy] = useState(false)
  const [recoveryError, setRecoveryError] = useState<string | null>(null)
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [infoNotice, setInfoNotice] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onBlur',
  })

  if (submitted) {
    return (
      <AuthLayout
        title="Xóa tài khoản Xây POS"
        description="Yêu cầu xóa tài khoản của bạn đã được ghi nhận."
        wide
      >
        <AccountDeletionSubmittedCard result={submitted.result} email={submitted.email} />
      </AuthLayout>
    )
  }

  if (status === 'bootstrapping') {
    return (
      <AuthLayout
        title="Xóa tài khoản Xây POS"
        description="Đang kiểm tra trạng thái đăng nhập của bạn…"
        wide
      >
        <p style={{ margin: 0, color: '#627d98', fontSize: 14 }}>Vui lòng chờ trong giây lát…</p>
      </AuthLayout>
    )
  }

  if (recoveredUser) {
    return (
      <AuthLayout
        title="Khôi phục tài khoản thành công"
        description="Yêu cầu xóa trước đó đã được hủy và quyền truy cập của bạn đã được khôi phục."
        wide
      >
        <div className="account-deletion-flow">
          <div className="account-deletion-success-box" role="status">
            <h3>Tài khoản đã hoạt động trở lại</h3>
            <p style={{ margin: 0 }}>
              Chào mừng trở lại, <strong>{recoveredUser.name}</strong> ({recoveredUser.email}). Bạn có thể tiếp tục sử
              dụng Xây POS ngay bây giờ.
            </p>
          </div>
          <div className="account-deletion-actions">
            <button
              type="button"
              className="brand-button brand-button-ghost"
              onClick={() => setRecoveredUser(null)}
            >
              Ở lại trang xóa tài khoản
            </button>
            <button
              type="button"
              className="brand-button brand-button-primary"
              onClick={() => navigate(defaultRouteForUser(recoveredUser), { replace: true })}
            >
              Vào ứng dụng
            </button>
          </div>
        </div>
      </AuthLayout>
    )
  }

  if (pendingRecovery) {
    const handleRestore = async () => {
      setRecoveryBusy(true)
      setRecoveryError(null)
      try {
        await authApi.cancelAccountDeletion({
          email: pendingRecovery.email,
          password: pendingRecovery.password,
        })
        try {
          const authResponse = await signIn({
            email: pendingRecovery.email,
            password: pendingRecovery.password,
          })
          setPendingRecovery(null)
          reset({ email: '', password: '' })
          setRecoveredUser(authResponse.user)
        } catch {
          setPendingRecovery(null)
          reset({ email: pendingRecovery.email, password: '' })
          setInfoNotice('Tài khoản đã được khôi phục thành công. Vui lòng đăng nhập lại để tiếp tục.')
        }
      } catch (error) {
        setRecoveryError(normalizeApiError(error).message)
      } finally {
        setRecoveryBusy(false)
      }
    }

    return (
      <AuthLayout
        title="Tài khoản đang chờ xóa"
        description="Bạn vẫn đang trong thời hạn 30 ngày ân hạn và có thể khôi phục tài khoản ngay."
        wide
      >
        <div className="account-deletion-flow">
          <div className="account-deletion-info-box" role="status">
            <h3>Yêu cầu xóa đang chờ xử lý</h3>
            <p style={{ margin: 0 }}>{formatPendingDeletionMessage(pendingRecovery.details)}</p>
          </div>

          <div className="account-deletion-summary">
            <dl className="account-deletion-facts">
              <dt>Email</dt>
              <dd>{pendingRecovery.email}</dd>
              <dt>Phạm vi</dt>
              <dd>
                {pendingRecovery.details?.scope === 'RESTAURANT_AND_ALL_USERS'
                  ? 'Toàn bộ nhà hàng và tất cả tài khoản nhân viên'
                  : 'Tài khoản cá nhân'}
              </dd>
              {pendingRecovery.details?.scheduledPurgeAt && (
                <>
                  <dt>Ngày xóa dự kiến</dt>
                  <dd>{formatDateTimeVi(pendingRecovery.details.scheduledPurgeAt)}</dd>
                </>
              )}
            </dl>
          </div>

          {recoveryError && (
            <div className="brand-alert brand-alert-error" role="alert">
              {recoveryError}
            </div>
          )}

          <div className="account-deletion-actions">
            <button
              type="button"
              className="brand-button brand-button-ghost"
              disabled={recoveryBusy}
              onClick={() => {
                setPendingRecovery(null)
                setRecoveryError(null)
              }}
            >
              Dùng tài khoản khác
            </button>
            <button
              type="button"
              className="brand-button brand-button-primary"
              disabled={recoveryBusy}
              onClick={() => void handleRestore()}
            >
              {recoveryBusy ? 'Đang khôi phục…' : 'Hủy xóa & Khôi phục'}
            </button>
          </div>
        </div>
      </AuthLayout>
    )
  }

  if (user) {
    return (
      <AuthLayout
        title="Xóa tài khoản Xây POS"
        description="Xem trước ảnh hưởng và xác nhận gửi yêu cầu xóa tài khoản của bạn."
        wide
      >
        <div className="account-deletion-account-bar">
          <div>
            <strong>{user.name}</strong>
            <span>
              {user.email} · {roleLabel(user.role)}
            </span>
          </div>
          <button
            type="button"
            className="brand-button brand-button-ghost"
            onClick={() => void signOut()}
          >
            Đổi tài khoản
          </button>
        </div>

        {user.role === 'SUPER_ADMIN' ? (
          <div className="account-deletion-flow">
            <div className="brand-alert brand-alert-error" role="alert">
              Tài khoản quản trị hệ thống không thể tự xóa.
            </div>
            <div className="account-deletion-actions">
              <Link className="brand-button brand-button-primary" to="/admin">
                Về trang quản trị
              </Link>
            </div>
          </div>
        ) : (
          <AccountDeletionFlow
            variant="page"
            onSubmitted={(result) => {
              const email = user.email
              setSubmitted({ result, email })
              clearSession()
            }}
          />
        )}
      </AuthLayout>
    )
  }

  const onLoginSubmit = async (values: LoginFormValues) => {
    setGeneralError(null)
    setInfoNotice(null)
    try {
      await signIn(values)
      reset({ email: '', password: '' })
    } catch (error) {
      const normalized = normalizeApiError(error)
      if (normalized.status === 403 && normalized.code === 'ACCOUNT_DELETION_PENDING') {
        setPendingRecovery({
          email: values.email.trim().toLowerCase(),
          password: values.password,
          details: extractAccountDeletionPendingDetails(normalized),
        })
        return
      }
      Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
        if (field === 'email' || field === 'password') setError(field, { message })
      })
      if (normalized.fieldErrors.email || normalized.fieldErrors.password) return
      setGeneralError(normalized.message)
    }
  }

  return (
    <AuthLayout
      title="Xóa tài khoản Xây POS"
      description="Đăng nhập bằng tài khoản bạn muốn xóa hoặc khôi phục yêu cầu xóa đang chờ."
      wide
    >
      <div className="account-deletion-policy-note">
        <div className="account-deletion-policy-header">
          <strong>
            {policyLang === 'en' ? 'Account & Data Deletion Policy' : 'Chính sách xóa tài khoản & dữ liệu'}
          </strong>
          <div className="account-deletion-lang-toggle" role="group" aria-label="Policy language">
            <button
              type="button"
              aria-pressed={policyLang === 'vi'}
              onClick={() => setPolicyLang('vi')}
            >
              VI
            </button>
            <button
              type="button"
              aria-pressed={policyLang === 'en'}
              onClick={() => setPolicyLang('en')}
            >
              EN
            </button>
          </div>
        </div>
        {policyLang === 'en' ? (
          <>
            <p>
              After confirmation, your {LEGAL_CONFIG.appName} account is locked immediately across all devices and will
              be permanently deleted/anonymized after a <strong>{LEGAL_CONFIG.gracePeriodDays}-day grace period</strong>
              .
            </p>
            <p>
              Personal identifiers (full name, email, phone number, login credentials) are deleted/anonymized, while
              invoices, accounting records, and audit logs are retained in anonymized form for legal compliance. If your
              account is pending deletion, sign in below within {LEGAL_CONFIG.gracePeriodDays} days to cancel and
              restore it.
            </p>
          </>
        ) : (
          <>
            <p>
              Sau khi xác nhận xóa, tài khoản bị khóa truy cập ngay lập tức và sẽ được xóa/ẩn danh vĩnh viễn sau{' '}
              <strong>{LEGAL_CONFIG.gracePeriodDays} ngày ân hạn</strong>.
            </p>
            <p>
              Thông tin định danh cá nhân (họ tên, email, số điện thoại, thông tin đăng nhập) sẽ bị xóa/ẩn danh; dữ liệu
              kế toán, hóa đơn và nhật ký kiểm toán được giữ ở dạng ẩn danh theo quy định pháp lý. Nếu tài khoản đang
              chờ xóa, bạn có thể đăng nhập tại đây để hủy yêu cầu và khôi phục.
            </p>
          </>
        )}
        <p className="account-deletion-legal-links">
          <Link to={`/privacy-policy?lang=${policyLang}`}>
            {policyLang === 'en' ? 'Privacy Policy' : 'Chính sách quyền riêng tư'}
          </Link>
          <span aria-hidden="true">·</span>
          <Link to={`/terms?lang=${policyLang}`}>
            {policyLang === 'en' ? 'Terms of Use' : 'Điều khoản sử dụng'}
          </Link>
        </p>
      </div>

      {infoNotice && (
        <div className="account-deletion-alert-success" role="status">
          {infoNotice}
        </div>
      )}

      <form onSubmit={(event) => void handleSubmit(onLoginSubmit)(event)} noValidate>
        {generalError && (
          <div className="brand-alert brand-alert-error" role="alert">
            {generalError}
          </div>
        )}
        <div className="field">
          <label htmlFor="deletion-login-email">Email</label>
          <input
            id="deletion-login-email"
            type="email"
            autoComplete="email"
            {...register('email')}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'deletion-login-email-error' : undefined}
          />
          {errors.email && (
            <span id="deletion-login-email-error" className="field-error">
              {errors.email.message}
            </span>
          )}
        </div>
        <PasswordField
          id="deletion-login-password"
          label="Mật khẩu"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <button
          className="brand-button brand-button-primary brand-button-block brand-button-large"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Đang xác thực…' : 'Đăng nhập để tiếp tục'}
        </button>
      </form>

      <p className="auth-switch">
        <Link to="/login">Quay lại trang đăng nhập</Link>
      </p>
    </AuthLayout>
  )
}

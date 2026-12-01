import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../store/authStore'
import { loginSchema, type LoginFormValues } from '../api/authSchemas'
import { postLoginRoute } from '../../../shared/utils/routing'
import { extractAccountDeletionPendingDetails, normalizeApiError } from '../../../shared/errors/normalizeApiError'
import { toast } from '../../../shared/ui/toast'
import type { AccountDeletionPendingDetails } from '../../../shared/types/auth'
import { AuthLayout } from '../components/AuthLayout'
import { PasswordField } from '../components/PasswordField'
import { AccountRecoveryDialog } from '../components/account-deletion/AccountRecoveryDialog'
import '../components/account-deletion/accountDeletion.css'

interface PendingRecoveryPrompt {
  email: string
  password: string
  details: AccountDeletionPendingDetails | null
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const signIn = useAuthStore((state) => state.signIn)
  const authNotice = useAuthStore((state) => state.authNotice)
  const setAuthNotice = useAuthStore((state) => state.setAuthNotice)
  const [generalError, setGeneralError] = useState<string | null>(null)
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null)
  const [recoveryPrompt, setRecoveryPrompt] = useState<PendingRecoveryPrompt | null>(null)
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema), mode: 'onBlur' })

  useEffect(() => () => useAuthStore.getState().setAuthNotice(null), [])

  const onSubmit = async (values: LoginFormValues) => {
    setGeneralError(null)
    setRecoveryNotice(null)
    setAuthNotice(null)
    try {
      const response = await signIn(values)
      const requested = new URLSearchParams(location.search).get('returnUrl')
      navigate(postLoginRoute(response.user, requested), { replace: true })
    } catch (error) {
      const normalized = normalizeApiError(error)
      if (normalized.status === 403 && normalized.code === 'ACCOUNT_DELETION_PENDING') {
        setRecoveryPrompt({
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

  const handleRecovered = async () => {
    if (!recoveryPrompt) return
    const { email, password } = recoveryPrompt
    toast.success('Đã khôi phục tài khoản thành công.')
    try {
      const response = await signIn({ email, password })
      setRecoveryPrompt(null)
      const requested = new URLSearchParams(location.search).get('returnUrl')
      navigate(postLoginRoute(response.user, requested), { replace: true })
    } catch {
      setRecoveryPrompt(null)
      setRecoveryNotice('Tài khoản đã được khôi phục thành công. Vui lòng bấm Đăng nhập để tiếp tục.')
    }
  }

  const statusNotice = recoveryNotice ?? authNotice

  return (
    <AuthLayout title="Đăng nhập" description="Nhập email và mật khẩu để tiếp tục.">
      <form onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
        {statusNotice && <div className="account-deletion-alert-success" role="status">{statusNotice}</div>}
        {generalError && <div className="brand-alert brand-alert-error" role="alert">{generalError}</div>}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" {...register('email')} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />
          {errors.email && <span id="email-error" className="field-error">{errors.email.message}</span>}
        </div>
        <PasswordField id="password" label="Mật khẩu" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <button className="brand-button brand-button-primary brand-button-block brand-button-large" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
      </form>
      <p className="auth-switch">Chưa có tài khoản? <Link to="/register">Đăng ký nhà hàng</Link></p>
      {recoveryPrompt && (
        <AccountRecoveryDialog
          email={recoveryPrompt.email}
          password={recoveryPrompt.password}
          details={recoveryPrompt.details}
          onRecovered={handleRecovered}
          onClose={() => setRecoveryPrompt(null)}
        />
      )}
    </AuthLayout>
  )
}

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../api/authApi'
import { changePasswordSchema, type ChangePasswordFormValues } from '../api/authSchemas'
import { useAuthStore } from '../store/authStore'
import { PasswordField } from './PasswordField'
import { Modal } from '../../../shared/components/AdminUi'
import { normalizeApiError } from '../../../shared/errors/normalizeApiError'

const PASSWORD_CHANGED_NOTICE = 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.'

const emptyValues: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmNewPassword: '',
}

export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const clearSession = useAuthStore((state) => state.clearSession)
  const setAuthNotice = useAuthStore((state) => state.setAuthNotice)
  const [generalError, setGeneralError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: emptyValues,
    mode: 'onBlur',
  })

  const handleClose = () => {
    if (isSubmitting) return
    reset(emptyValues)
    onClose()
  }

  const onSubmit = async (values: ChangePasswordFormValues) => {
    setGeneralError(null)
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        confirmNewPassword: values.confirmNewPassword,
      })
      reset(emptyValues)
      onClose()
      clearSession()
      setAuthNotice(PASSWORD_CHANGED_NOTICE)
      navigate('/login', { replace: true })
    } catch (error) {
      const normalized = normalizeApiError(error)
      if (normalized.code === 'INVALID_CREDENTIALS') {
        setError('currentPassword', { message: 'Mật khẩu hiện tại không đúng.' })
        return
      }
      if (normalized.code === 'PASSWORD_UNCHANGED') {
        setError('newPassword', { message: 'Mật khẩu mới phải khác mật khẩu hiện tại.' })
        return
      }
      if (normalized.code === 'PASSWORD_CONFIRMATION_MISMATCH') {
        setError('confirmNewPassword', { message: 'Mật khẩu xác nhận không khớp.' })
        return
      }
      let hasFieldError = false
      Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
        if (field === 'currentPassword' || field === 'newPassword' || field === 'confirmNewPassword') {
          setError(field, { message })
          hasFieldError = true
        }
      })
      if (hasFieldError) return
      setGeneralError(normalized.message)
    }
  }

  return (
    <Modal title="Đổi mật khẩu" onClose={handleClose} className="ui-confirm">
      <form className="modal-form" onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
        <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
          Sau khi đổi mật khẩu, tài khoản sẽ được đăng xuất khỏi tất cả thiết bị để bảo mật.
        </p>

        {generalError && (
          <div className="general-error" role="alert">
            {generalError}
          </div>
        )}

        <PasswordField
          id="change-current-password"
          label="Mật khẩu hiện tại"
          autoComplete="current-password"
          maxLength={200}
          disabled={isSubmitting}
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />

        <div>
          <PasswordField
            id="change-new-password"
            label="Mật khẩu mới"
            autoComplete="new-password"
            maxLength={100}
            disabled={isSubmitting}
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
            Tối thiểu 8 ký tự, khác mật khẩu hiện tại.
          </p>
        </div>

        <PasswordField
          id="change-confirm-password"
          label="Nhập lại mật khẩu mới"
          autoComplete="new-password"
          maxLength={100}
          disabled={isSubmitting}
          error={errors.confirmNewPassword?.message}
          {...register('confirmNewPassword')}
        />

        <div className="modal-actions">
          <button type="button" className="button button-ghost" onClick={handleClose} disabled={isSubmitting}>
            Hủy
          </button>
          <button type="submit" className="button button-primary" disabled={isSubmitting}>
            {isSubmitting ? 'Đang lưu…' : 'Đổi mật khẩu'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

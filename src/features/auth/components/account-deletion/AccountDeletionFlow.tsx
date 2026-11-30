import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { authApi } from '../../api/authApi'
import { accountDeletionSchema, type AccountDeletionFormValues } from '../../api/authSchemas'
import { useAuthStore } from '../../store/authStore'
import { PasswordField } from '../PasswordField'
import { LoadingSkeleton } from '../../../../shared/components/AdminUi'
import { normalizeApiError } from '../../../../shared/errors/normalizeApiError'
import { formatDateTimeVi } from '../../../../shared/utils/adminFormatting'
import type { AccountDeletionPreviewResponse, AccountDeletionRequestResponse } from '../../../../shared/types/auth'
import './accountDeletion.css'

export interface AccountDeletionFlowProps {
  onSubmitted: (result: AccountDeletionRequestResponse) => void
  onCancel?: () => void
  variant?: 'modal' | 'page'
}

export function AccountDeletionFlow({ onSubmitted, onCancel, variant = 'page' }: AccountDeletionFlowProps) {
  const userId = useAuthStore((state) => state.user?.id ?? 'anonymous')
  const [step, setStep] = useState<'preview' | 'confirm'>('preview')

  const previewQuery = useQuery({
    queryKey: ['auth', 'deletion-preview', userId],
    queryFn: ({ signal }) => authApi.getDeletionPreview(signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  })

  if (previewQuery.isPending) {
    return (
      <div className="account-deletion-flow">
        <p style={{ margin: 0, color: '#627d98', fontSize: 14 }}>Đang kiểm tra ảnh hưởng trước khi xóa tài khoản…</p>
        <LoadingSkeleton rows={4} />
      </div>
    )
  }

  if (previewQuery.isError) {
    const normalized = normalizeApiError(previewQuery.error)
    const blocked = normalized.code === 'SUPER_ADMIN_DELETION_NOT_ALLOWED'
    return (
      <div className="account-deletion-flow">
        <div className="brand-alert brand-alert-error" role="alert">
          {normalized.message}
        </div>
        <div className="account-deletion-actions">
          {onCancel && (
            <button type="button" className="button button-ghost" onClick={onCancel}>
              Đóng
            </button>
          )}
          {!blocked && (
            <button type="button" className="button button-primary" onClick={() => void previewQuery.refetch()}>
              Thử lại
            </button>
          )}
        </div>
      </div>
    )
  }

  const preview = previewQuery.data

  if (step === 'confirm') {
    return (
      <ConfirmDeletionStep
        preview={preview}
        variant={variant}
        onBack={() => setStep('preview')}
        onSubmitted={onSubmitted}
      />
    )
  }

  return (
    <PreviewDeletionStep
      preview={preview}
      variant={variant}
      onCancel={onCancel}
      onContinue={() => setStep('confirm')}
    />
  )
}

function PreviewDeletionStep({
  preview,
  variant,
  onCancel,
  onContinue,
}: {
  preview: AccountDeletionPreviewResponse
  variant: 'modal' | 'page'
  onCancel?: () => void
  onContinue: () => void
}) {
  const purgeDate = formatDateTimeVi(preview.scheduledPurgeAtPreview)
  const secondaryBtn = variant === 'page' ? 'brand-button brand-button-ghost' : 'button button-ghost'
  const dangerBtn = variant === 'page' ? 'brand-button brand-button-danger' : 'button button-danger-solid'

  return (
    <div className="account-deletion-flow">
      {preview.willDeleteRestaurant ? (
        <div className="account-deletion-danger-box" role="region" aria-label="Cảnh báo xóa nhà hàng">
          <h3>Cảnh báo: Toàn bộ nhà hàng và mọi tài khoản nhân viên sẽ bị xóa</h3>
          <p style={{ margin: 0 }}>
            Bạn là chủ quán duy nhất của nhà hàng này. Gửi yêu cầu xóa sẽ khóa ngay lập tức toàn bộ nhà hàng và toàn bộ
            tài khoản nhân viên liên quan.
          </p>
          <ul className="account-deletion-list">
            <li>
              <strong>Nhân viên đang hoạt động bị ảnh hưởng:</strong> {preview.activeStaffCount} tài khoản nhân viên.
            </li>
            {preview.hasActiveSubscription && (
              <li>
                <strong>Gói dịch vụ đang hoạt động:</strong> có hiệu lực đến{' '}
                {formatDateTimeVi(preview.subscriptionEndAt)} sẽ bị chấm dứt khi nhà hàng bị xóa.
              </li>
            )}
            {preview.pendingPurchaseCount > 0 && (
              <li>
                <strong>Đơn mua gói chờ thanh toán:</strong> {preview.pendingPurchaseCount} đơn sẽ bị hủy.
              </li>
            )}
            {preview.openTableSessionCount > 0 && (
              <li>
                <strong>Phiên bàn đang mở:</strong> hiện có {preview.openTableSessionCount} phiên bàn đang mở tại nhà
                hàng.
              </li>
            )}
          </ul>
        </div>
      ) : (
        <div className="account-deletion-info-box" role="region" aria-label="Phạm vi xóa tài khoản">
          <h3>Chỉ xóa tài khoản cá nhân của bạn</h3>
          <p style={{ margin: 0 }}>
            Dữ liệu vận hành của nhà hàng và tài khoản của các nhân viên khác sẽ không bị ảnh hưởng.
          </p>
        </div>
      )}

      <div className="account-deletion-summary">
        <p className="account-deletion-summary-title">Thông tin về thời gian chờ & dữ liệu</p>
        <dl className="account-deletion-facts">
          <dt>Thời gian ân hạn</dt>
          <dd>{preview.gracePeriodDays} ngày</dd>
          <dt>Dự kiến xóa vĩnh viễn</dt>
          <dd>{purgeDate}</dd>
        </dl>
        <ul className="account-deletion-list">
          <li>
            <strong>Hiệu lực ngay lập tức:</strong> tài khoản bị khóa đăng nhập và đăng xuất khỏi tất cả thiết bị ngay
            khi xác nhận. Bạn có thể đăng nhập lại trong vòng {preview.gracePeriodDays} ngày để hủy yêu cầu và khôi
            phục.
          </li>
          <li>
            <strong>Dữ liệu bị xóa / ẩn danh sau {preview.gracePeriodDays} ngày:</strong> họ tên, email, số điện thoại,
            thông tin đăng nhập và các phiên làm việc cá nhân.
          </li>
          <li>
            <strong>Dữ liệu được lưu giữ ở dạng ẩn danh:</strong> hóa đơn, báo cáo doanh thu, sổ quỹ, chứng từ kế toán
            và nhật ký kiểm toán nhằm tuân thủ quy định pháp lý và đối soát.
          </li>
        </ul>
      </div>

      <div className="account-deletion-actions">
        {onCancel && (
          <button type="button" className={secondaryBtn} onClick={onCancel}>
            Hủy
          </button>
        )}
        <button type="button" className={dangerBtn} onClick={onContinue}>
          Tiếp tục xóa tài khoản
        </button>
      </div>
    </div>
  )
}

function ConfirmDeletionStep({
  preview,
  variant,
  onBack,
  onSubmitted,
}: {
  preview: AccountDeletionPreviewResponse
  variant: 'modal' | 'page'
  onBack: () => void
  onSubmitted: (result: AccountDeletionRequestResponse) => void
}) {
  const [generalError, setGeneralError] = useState<string | null>(null)
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AccountDeletionFormValues>({
    resolver: zodResolver(accountDeletionSchema),
    defaultValues: {
      currentPassword: '',
      confirmRestaurantDeletion: false,
      reason: '',
    },
    mode: 'onBlur',
  })

  const currentPassword = useWatch({ control, name: 'currentPassword' }) ?? ''
  const confirmRestaurantDeletion = useWatch({ control, name: 'confirmRestaurantDeletion' }) ?? false
  const reasonValue = useWatch({ control, name: 'reason' }) ?? ''

  const confirmationMissing = preview.requiresRestaurantConfirmation && !confirmRestaurantDeletion
  const submitDisabled = isSubmitting || confirmationMissing || currentPassword.length === 0

  const secondaryBtn = variant === 'page' ? 'brand-button brand-button-ghost' : 'button button-ghost'
  const dangerBtn = variant === 'page' ? 'brand-button brand-button-danger' : 'button button-danger-solid'

  const onSubmit = async (values: AccountDeletionFormValues) => {
    setGeneralError(null)
    if (preview.requiresRestaurantConfirmation && !values.confirmRestaurantDeletion) {
      setGeneralError('Vui lòng tích xác nhận xóa toàn bộ nhà hàng trước khi tiếp tục.')
      return
    }
    try {
      const result = await authApi.requestAccountDeletion({
        currentPassword: values.currentPassword,
        ...(preview.requiresRestaurantConfirmation ? { confirmRestaurantDeletion: true } : {}),
        ...(values.reason.trim() ? { reason: values.reason.trim() } : {}),
      })
      reset({ currentPassword: '', confirmRestaurantDeletion: false, reason: '' })
      onSubmitted(result)
    } catch (error) {
      const normalized = normalizeApiError(error)
      if (normalized.code === 'INVALID_CREDENTIALS') {
        setError('currentPassword', { message: 'Mật khẩu hiện tại không đúng.' })
        return
      }
      Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
        if (field === 'currentPassword' || field === 'reason') {
          setError(field, { message })
        }
      })
      if (normalized.fieldErrors.currentPassword || normalized.fieldErrors.reason) return
      setGeneralError(normalized.message)
    }
  }

  return (
    <form className="account-deletion-flow" onSubmit={(event) => void handleSubmit(onSubmit)(event)} noValidate>
      {generalError && (
        <div className="brand-alert brand-alert-error" role="alert">
          {generalError}
        </div>
      )}

      {preview.requiresRestaurantConfirmation && (
        <label className="account-deletion-checkbox" htmlFor="confirm-restaurant-deletion">
          <input
            id="confirm-restaurant-deletion"
            type="checkbox"
            disabled={isSubmitting}
            {...register('confirmRestaurantDeletion')}
          />
          <span>
            Tôi hiểu rằng thao tác này sẽ xóa vĩnh viễn toàn bộ nhà hàng, dữ liệu vận hành và tài khoản của tất cả nhân
            viên sau {preview.gracePeriodDays} ngày.
          </span>
        </label>
      )}

      <PasswordField
        id="deletion-current-password"
        label="Mật khẩu hiện tại"
        autoComplete="current-password"
        maxLength={200}
        disabled={isSubmitting}
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />

      <div className="field">
        <label htmlFor="deletion-reason">
          Lý do xóa <span className="auth-optional">(tùy chọn)</span>
        </label>
        <textarea
          id="deletion-reason"
          rows={3}
          maxLength={500}
          placeholder="Ví dụ: Ngưng kinh doanh hoặc không còn nhu cầu sử dụng"
          disabled={isSubmitting}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby={errors.reason ? 'deletion-reason-error' : undefined}
          {...register('reason')}
        />
        <div className="account-deletion-reason-meta">
          <span>
            {errors.reason && (
              <span id="deletion-reason-error" className="field-error">
                {errors.reason.message}
              </span>
            )}
          </span>
          <span>{reasonValue.length}/500</span>
        </div>
      </div>

      <div className="account-deletion-actions">
        <button
          type="button"
          className={secondaryBtn}
          disabled={isSubmitting}
          onClick={() => {
            reset({ currentPassword: '', confirmRestaurantDeletion: false, reason: '' })
            onBack()
          }}
        >
          Quay lại
        </button>
        <button type="submit" className={dangerBtn} disabled={submitDisabled}>
          {isSubmitting ? 'Đang gửi yêu cầu…' : 'Xác nhận xóa tài khoản'}
        </button>
      </div>
    </form>
  )
}

import { useState } from 'react'
import { authApi } from '../../api/authApi'
import { Modal } from '../../../../shared/components/AdminUi'
import { normalizeApiError } from '../../../../shared/errors/normalizeApiError'
import { formatDateTimeVi } from '../../../../shared/utils/adminFormatting'
import type { AccountDeletionPendingDetails, CancelAccountDeletionResponse } from '../../../../shared/types/auth'
import { formatPendingDeletionMessage } from './accountDeletionMessages'
import './accountDeletion.css'

export interface AccountRecoveryDialogProps {
  email: string
  password: string
  details: AccountDeletionPendingDetails | null
  onRecovered: (result: CancelAccountDeletionResponse) => Promise<void> | void
  onClose: () => void
}

export function AccountRecoveryDialog({
  email,
  password,
  details,
  onRecovered,
  onClose,
}: AccountRecoveryDialogProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleRestore = async () => {
    setBusy(true)
    setError(null)
    try {
      const result = await authApi.cancelAccountDeletion({ email, password })
      await onRecovered(result)
    } catch (err) {
      setError(normalizeApiError(err).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Tài khoản đang chờ xóa vĩnh viễn" onClose={busy ? () => undefined : onClose} className="ui-confirm">
      <div className="modal-form">
        <p style={{ margin: 0, lineHeight: 1.55 }}>{formatPendingDeletionMessage(details)}</p>
        {details?.scheduledPurgeAt && (
          <div className="account-deletion-summary">
            <dl className="account-deletion-facts">
              <dt>Email</dt>
              <dd>{email}</dd>
              <dt>Phạm vi</dt>
              <dd>
                {details.scope === 'RESTAURANT_AND_ALL_USERS'
                  ? 'Toàn bộ nhà hàng và tất cả tài khoản nhân viên'
                  : 'Tài khoản cá nhân'}
              </dd>
              <dt>Ngày xóa dự kiến</dt>
              <dd>{formatDateTimeVi(details.scheduledPurgeAt)}</dd>
            </dl>
          </div>
        )}
        {error && (
          <div className="general-error" role="alert">
            {error}
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="button button-ghost" onClick={onClose} disabled={busy}>
            Đóng
          </button>
          <button type="button" className="button button-primary" onClick={() => void handleRestore()} disabled={busy}>
            {busy ? 'Đang khôi phục…' : 'Hủy xóa & Khôi phục'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

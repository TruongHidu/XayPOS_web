import { Link } from 'react-router-dom'
import { formatDateTimeVi } from '../../../../shared/utils/adminFormatting'
import type { AccountDeletionRequestResponse } from '../../../../shared/types/auth'
import './accountDeletion.css'

export function AccountDeletionSubmittedCard({
  result,
  email,
}: {
  result: AccountDeletionRequestResponse
  email?: string | null
}) {
  const scopeLabel =
    result.scope === 'RESTAURANT_AND_ALL_USERS'
      ? 'Toàn bộ nhà hàng và tất cả tài khoản nhân viên'
      : 'Chỉ tài khoản cá nhân'

  return (
    <div className="account-deletion-flow">
      <div className="account-deletion-success-box" role="status">
        <h2>Đã gửi yêu cầu xóa tài khoản</h2>
        <p style={{ margin: 0 }}>
          Tài khoản của bạn đã được khóa truy cập và đăng xuất khỏi toàn bộ thiết bị. Yêu cầu xóa vĩnh viễn đã được lên
          lịch thành công.
        </p>
      </div>

      <div className="account-deletion-summary">
        <dl className="account-deletion-facts">
          {email && (
            <>
              <dt>Tài khoản</dt>
              <dd>{email}</dd>
            </>
          )}
          <dt>Phạm vi</dt>
          <dd>{scopeLabel}</dd>
          <dt>Dự kiến xóa vĩnh viễn</dt>
          <dd>{formatDateTimeVi(result.scheduledPurgeAt)}</dd>
          <dt>Trạng thái</dt>
          <dd>Đang chờ xóa (30 ngày ân hạn)</dd>
        </dl>
        <p style={{ margin: 0, color: '#334e68' }}>
          Nếu đổi ý, bạn chỉ cần đăng nhập lại bằng email và mật khẩu trước thời điểm trên để hủy yêu cầu xóa và khôi
          phục tài khoản.
        </p>
      </div>

      <div className="account-deletion-actions">
        <Link className="brand-button brand-button-ghost" to="/">
          Về trang chủ
        </Link>
        <Link className="brand-button brand-button-primary" to="/login">
          Về trang đăng nhập
        </Link>
      </div>
    </div>
  )
}

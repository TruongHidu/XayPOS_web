import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTenantAccess } from '../../../shared/access/useTenantAccess'
import { setAccessToken } from '../../../shared/api/httpClient'
import { Modal } from '../../../shared/components/AdminUi'
import { GooglePlayBadge, GooglePlayQrCard } from '../../../shared/components/GooglePlayBadge'
import { env } from '../../../shared/config/env'
import { sessionHint } from '../../../shared/storage/sessionHint'
import { PageTitle, Panel, StatusBadge } from '../../../shared/ui/Display'
import { ChangePasswordModal } from '../../auth/components/ChangePasswordModal'
import { AccountDeletionFlow } from '../../auth/components/account-deletion/AccountDeletionFlow'
import { useAuthStore } from '../../auth/store/authStore'
import { roleLabel } from '../../../shared/utils/roleLabels'
import { MenuLinkSection } from '../components/MenuLinkSection'
import { QrOrderingSection } from '../components/QrOrderingSection'
import { RestaurantProfileSection } from '../components/RestaurantProfileSection'
import { TransferAccountSection } from '../components/TransferAccountSection'
import {
  canDeleteOwnAccount,
  canManageMenuLink,
  canManageTransferAccount,
  canUpdateQrOrdering,
  canUpdateRestaurantProfile,
  canViewPackage,
  canViewQrOrdering,
  canViewRestaurantProfile,
  canViewTransferAccount,
} from '../policies/settingsAccessPolicy'
import { packageFeatureLabel } from '../utils/settingsLabels'
import '../settings.css'

const formatDay = (iso: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(new Date(iso))

export function SettingsPage() {
  const { access } = useTenantAccess()
  const user = useAuthStore((state) => state.user)
  const entitlement = useAuthStore((state) => state.entitlement)
  const signOut = useAuthStore((state) => state.signOut)
  const navigate = useNavigate()
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [deletionOpen, setDeletionOpen] = useState(false)
  return (
    <div className="ui-page settings-page">
      <PageTitle
        title="Cài đặt"
        description="Thông tin nhà hàng, gọi món qua QR, QR menu, nhận chuyển khoản và gói dịch vụ."
      />
      {canViewRestaurantProfile(access) && <RestaurantProfileSection canEdit={canUpdateRestaurantProfile(access)} />}
      {canViewQrOrdering(access) && <QrOrderingSection canEdit={canUpdateQrOrdering(access)} />}
      {canManageMenuLink(access) && <MenuLinkSection />}
      {canViewTransferAccount(access) && <TransferAccountSection canEdit={canManageTransferAccount(access)} />}
      {canViewPackage(access) && entitlement && (
        <Panel title="Gói dịch vụ">
          <dl className="ui-facts">
            <dt>Gói</dt>
            <dd>
              {entitlement.packageName ?? entitlement.packageCode}{' '}
              <StatusBadge tone={entitlement.status === 'ACTIVE' ? 'success' : 'warning'}>
                {entitlement.status === 'ACTIVE' ? 'Đang hoạt động' : entitlement.status}
              </StatusBadge>
            </dd>
            <dt>Hiệu lực</dt>
            <dd>
              {formatDay(entitlement.startAt)} → {formatDay(entitlement.endAt)}
            </dd>
            <dt>Số nhân viên tối đa</dt>
            <dd>{entitlement.maxStaff ?? 'Không giới hạn'}</dd>
          </dl>
          <div className="settings-features" aria-label="Chức năng trong gói">
            {entitlement.features.map((feature) => (
              <span key={feature.code} className="ui-badge ui-badge-primary">
                {packageFeatureLabel(feature.code)}
              </span>
            ))}
          </div>
        </Panel>
      )}
      <Panel title="Tài khoản của tôi">
        <dl className="ui-facts">
          <dt>Họ tên</dt>
          <dd>{user?.name}</dd>
          <dt>Email</dt>
          <dd>{user?.email}</dd>
          <dt>Vai trò</dt>
          <dd>{roleLabel(user?.role)}</dd>
        </dl>
        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="button button-secondary" onClick={() => setChangePasswordOpen(true)}>
            Đổi mật khẩu
          </button>
          <button
            type="button"
            className="button button-ghost"
            onClick={async () => {
              await signOut()
              navigate('/login', { replace: true })
            }}
          >
            Đăng xuất
          </button>
        </div>
        {canDeleteOwnAccount(access) && (
          <div className="account-deletion-danger-zone">
            <div className="account-deletion-danger-zone-copy">
              <strong>Xóa tài khoản</strong>
              <span>
                Yêu cầu xóa sẽ khóa truy cập ngay lập tức và xóa vĩnh viễn sau 30 ngày ân hạn. Bạn có thể đăng nhập lại
                trong thời gian chờ để khôi phục.
              </span>
            </div>
            <button type="button" className="button button-danger" onClick={() => setDeletionOpen(true)}>
              Xóa tài khoản
            </button>
          </div>
        )}
      </Panel>
      <Panel title="Ứng dụng di động">
        <div className="settings-app-download">
          <div className="settings-app-download-copy">
            <strong>Tải {env.appName} trên Google Play (Android)</strong>
            <p className="muted">
              Cài ứng dụng lên điện thoại của chủ quán và nhân viên để gọi món tại bàn, theo dõi đơn và quản lý vận
              hành đồng bộ với web.
            </p>
            <div className="settings-app-download-actions">
              <GooglePlayBadge variant="dark" size="sm" />
            </div>
          </div>
          <GooglePlayQrCard size={120} caption="Quét để tải trên CH Play" />
        </div>
      </Panel>
      {changePasswordOpen && <ChangePasswordModal onClose={() => setChangePasswordOpen(false)} />}
      {deletionOpen && (
        <Modal
          title="Xóa tài khoản"
          className="account-deletion-modal"
          onClose={() => setDeletionOpen(false)}
        >
          <AccountDeletionFlow
            variant="modal"
            onCancel={() => setDeletionOpen(false)}
            onSubmitted={(result) => {
              const email = user?.email ?? null
              setAccessToken(null)
              sessionHint.clear()
              setDeletionOpen(false)
              navigate('/account-deletion', {
                replace: true,
                state: { submittedResult: result, email },
              })
            }}
          />
        </Modal>
      )}
    </div>
  )
}

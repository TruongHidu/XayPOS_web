import { formatDateTimeVi } from '../../../../shared/utils/adminFormatting'
import type { AccountDeletionPendingDetails } from '../../../../shared/types/auth'

export function formatPendingDeletionMessage(details: AccountDeletionPendingDetails | null): string {
  const formattedDate = details?.scheduledPurgeAt ? formatDateTimeVi(details.scheduledPurgeAt) : null
  const isRestaurantScope = details?.scope === 'RESTAURANT_AND_ALL_USERS'
  if (isRestaurantScope && formattedDate) {
    return `Tài khoản chủ quán và toàn bộ nhà hàng của bạn đang chờ xóa vĩnh viễn vào ngày ${formattedDate}. Bạn có muốn hủy yêu cầu xóa và khôi phục quyền truy cập ngay không?`
  }
  if (isRestaurantScope) {
    return 'Tài khoản chủ quán và toàn bộ nhà hàng của bạn đang chờ xóa vĩnh viễn. Bạn có muốn hủy yêu cầu xóa và khôi phục quyền truy cập ngay không?'
  }
  if (formattedDate) {
    return `Tài khoản của bạn đang chờ xóa vĩnh viễn vào ngày ${formattedDate}. Bạn có muốn hủy yêu cầu xóa và khôi phục tài khoản ngay không?`
  }
  return 'Tài khoản của bạn đang chờ xóa vĩnh viễn. Bạn có muốn hủy yêu cầu xóa và khôi phục tài khoản ngay không?'
}

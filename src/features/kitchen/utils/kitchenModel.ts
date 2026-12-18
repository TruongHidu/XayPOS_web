import { registerTenantErrors, tenantError } from '../../../shared/errors/tenantErrorMessages'
import type { KitchenItem } from '../schemas'

export type KitchenStatus = KitchenItem['itemStatus']

/** When the line reached the kitchen (old rows without sentToKitchenAt queue by createdAt). */
export const sentAt = (item: KitchenItem) => Date.parse(item.sentToKitchenAt ?? item.createdAt)

/** Compact single-line wait label ("12 phút", "2g 15p", "6 ngày 8g") so badges never wrap vertically. */
export function waitedLabel(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  if (minutes < 1) return 'Vừa xong'
  if (minutes < 60) return `${minutes} phút`
  const hours = Math.floor(minutes / 60)
  const remMin = minutes % 60
  if (hours < 24) return `${hours}g ${String(remMin).padStart(2, '0')}p`
  const days = Math.floor(hours / 24)
  const remHours = hours % 24
  return remHours > 0 ? `${days} ngày ${remHours}g` : `${days} ngày`
}

/** Full wait label for hover tooltips. */
export function waitedFullLabel(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  if (minutes < 1) return 'Vừa gửi bếp'
  if (minutes < 60) return `Chờ ${minutes} phút`
  return `Chờ ${Math.floor(minutes / 60)} giờ ${String(minutes % 60).padStart(2, '0')} phút`
}

/** Shortens UUID-length order codes (e.g. OD-5E5BED...E6EB464F -> OD-5E5B…464F) while keeping short codes intact. */
export function shortOrderCode(code: string) {
  if (code.length <= 16) return code
  return `${code.slice(0, 7)}…${code.slice(-6)}`
}

export interface KitchenRejectErrorContext {
  itemStatus: KitchenStatus
  markOutOfStock: boolean
  hasOrderCancel: boolean
  hasMenuAvailability: boolean
}

export interface KitchenRejectErrorInfo {
  code: string
  status?: number
  message: string
  shouldRefetch: boolean
  closeDialog: boolean
}

/** Maps backend reject error responses to clear Vietnamese guidance for kitchen staff. */
export function resolveKitchenRejectError(error: unknown, ctx: KitchenRejectErrorContext): KitchenRejectErrorInfo {
  const err = tenantError(error)
  const code = err.code
  const status = err.status

  if (code === 'VALIDATION_ERROR' || status === 400) {
    return {
      code,
      status,
      message: 'Vui lòng nhập lý do từ chối hợp lệ (1–1000 ký tự, không chỉ khoảng trắng).',
      shouldRefetch: false,
      closeDialog: false,
    }
  }

  if (code === 'FEATURE_NOT_ENTITLED') {
    return {
      code,
      status,
      message: ctx.markOutOfStock
        ? 'Gói dịch vụ chưa bật tính năng Màn hình bếp (KDS) hoặc Quản lý thực đơn.'
        : 'Gói dịch vụ hiện tại chưa bật tính năng Màn hình bếp (KDS).',
      shouldRefetch: false,
      closeDialog: false,
    }
  }

  if (status === 403 || code === 'FORBIDDEN' || code === 'ACCESS_DENIED') {
    if (ctx.markOutOfStock && !ctx.hasMenuAvailability) {
      return {
        code,
        status,
        message: 'Bạn không có quyền đổi trạng thái thực đơn. Bỏ chọn "Đánh dấu tạm hết hàng" hoặc liên hệ quản lý.',
        shouldRefetch: false,
        closeDialog: false,
      }
    }
    if (ctx.itemStatus === 'COOKING' && !ctx.hasOrderCancel) {
      return {
        code,
        status,
        message:
          'Món này đang chế biến và đã trừ nguyên liệu trong kho. Vui lòng báo Quản lý hoặc Chủ quán xác nhận hủy.',
        shouldRefetch: false,
        closeDialog: false,
      }
    }
    return {
      code,
      status,
      message: ctx.markOutOfStock
        ? 'Bạn không có đủ quyền để từ chối món hoặc đổi trạng thái thực đơn. Vui lòng liên hệ quản lý.'
        : 'Bạn không có quyền từ chối món này. Vui lòng liên hệ quản lý hoặc chủ quán.',
      shouldRefetch: false,
      closeDialog: false,
    }
  }

  if (code === 'ORDER_ITEM_NOT_EDITABLE') {
    return {
      code,
      status,
      message: 'Món đã chuyển sang Sẵn sàng hoặc Đã giao nên không thể từ chối. Hàng đợi đã được tải lại.',
      shouldRefetch: true,
      closeDialog: true,
    }
  }

  if (code === 'ORDER_HAS_FINANCIAL_OBLIGATIONS') {
    return {
      code,
      status,
      message: 'Đơn đã thanh toán một phần hoặc toàn bộ, không thể từ chối món tại bếp. Vui lòng liên hệ thu ngân/quản lý.',
      shouldRefetch: true,
      closeDialog: false,
    }
  }

  if (code === 'CONCURRENT_ORDER_UPDATE') {
    return {
      code,
      status,
      message: 'Đơn vừa có thay đổi mới. Hàng đợi bếp đã được làm mới, vui lòng kiểm tra và thao tác lại.',
      shouldRefetch: true,
      closeDialog: true,
    }
  }

  if (code === 'INVALID_ORDER_ITEM_TRANSITION') {
    return {
      code,
      status,
      message: 'Đơn chưa gửi bếp hoặc đã hoàn tất/hủy. Hàng đợi bếp đã được tải lại.',
      shouldRefetch: true,
      closeDialog: true,
    }
  }

  return {
    code,
    status,
    message: err.message,
    shouldRefetch: status === 409,
    closeDialog: false,
  }
}

/** Waiting longer than these minutes turns the ticket orange / red. */
export const WARN_MINUTES = 10
export const LATE_MINUTES = 20
export type Urgency = 'normal' | 'warn' | 'late'
export const urgencyOf = (ms: number): Urgency => (ms >= LATE_MINUTES * 60_000 ? 'late' : ms >= WARN_MINUTES * 60_000 ? 'warn' : 'normal')

export const seatingLabel = (item: Pick<KitchenItem, 'serviceType' | 'tableName' | 'tableCode'>) =>
  item.serviceType === 'TAKEAWAY' ? 'Mang đi' : (item.tableName ?? item.tableCode ?? 'Tại bàn')

export interface KitchenTicket {
  orderId: string
  orderCode: string
  /** Highest version seen for the order (all its lines carry one). */
  orderVersion: number
  seating: string
  serviceType: KitchenItem['serviceType']
  firstSentAt: number
  items: KitchenItem[]
}

const statusRank: Record<KitchenStatus, number> = { COOKING: 0, PENDING: 1, READY: 2 }

/** One ticket per order, oldest first (first-in, first-out); lines cooking first. */
export function groupTickets(items: KitchenItem[], knownVersions: Map<string, number>): KitchenTicket[] {
  const tickets = new Map<string, KitchenTicket>()
  for (const item of items) {
    const ticket = tickets.get(item.orderId)
    if (ticket) {
      ticket.items.push(item)
      ticket.orderVersion = Math.max(ticket.orderVersion, item.orderVersion)
      ticket.firstSentAt = Math.min(ticket.firstSentAt, sentAt(item))
    } else
      tickets.set(item.orderId, {
        orderId: item.orderId,
        orderCode: item.orderCode,
        orderVersion: Math.max(item.orderVersion, knownVersions.get(item.orderId) ?? 0),
        seating: seatingLabel(item),
        serviceType: item.serviceType,
        firstSentAt: sentAt(item),
        items: [item],
      })
  }
  for (const ticket of tickets.values())
    ticket.items.sort((a, b) => statusRank[a.itemStatus] - statusRank[b.itemStatus] || sentAt(a) - sentAt(b))
  return [...tickets.values()].sort((a, b) => a.firstSentAt - b.firstSentAt)
}

export interface DishSummary {
  key: string
  name: string
  unit: string
  pending: number
  cooking: number
  notes: string[]
  oldestSentAt: number
}

/** "Theo món": how many of each dish to cook, merging the same name + unit across orders. */
export function summarizeDishes(items: KitchenItem[]): DishSummary[] {
  const dishes = new Map<string, DishSummary>()
  for (const item of items) {
    if (item.itemStatus === 'READY') continue
    const key = `${item.itemName}\u0000${item.unit}`
    const dish = dishes.get(key) ?? { key, name: item.itemName, unit: item.unit, pending: 0, cooking: 0, notes: [], oldestSentAt: sentAt(item) }
    if (item.itemStatus === 'PENDING') dish.pending += item.quantity
    else dish.cooking += item.quantity
    if (item.note) dish.notes.push(`${seatingLabel(item)}: ${item.note}`)
    dish.oldestSentAt = Math.min(dish.oldestSentAt, sentAt(item))
    dishes.set(key, dish)
  }
  return [...dishes.values()].sort((a, b) => a.oldestSentAt - b.oldestSentAt)
}

export const formatQty = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 3 })

registerTenantErrors({
  INVALID_KITCHEN_RESPONSE: 'Dữ liệu hàng đợi bếp không hợp lệ. Tải lại hàng đợi.',
  INVALID_ORDER_ITEM_TRANSITION: 'Món đã được người khác cập nhật hoặc đơn đã hoàn tất/hủy. Tải lại hàng đợi để xem trạng thái mới.',
  ORDER_ITEM_NOT_EDITABLE: 'Món đã chuyển sang Sẵn sàng hoặc Đã giao, không thể chỉnh sửa hoặc từ chối.',
  ORDER_HAS_FINANCIAL_OBLIGATIONS: 'Đơn đã thanh toán, không thể từ chối món. Liên hệ thu ngân hoặc quản lý.',
  CONCURRENT_ORDER_UPDATE: 'Đơn vừa thay đổi (gọi thêm hoặc cập nhật khác). Tải lại hàng đợi rồi thao tác lại.',
  EMPTY_ORDER: 'Đơn không còn món nào cần làm.',
  ORDER_NOT_FOUND: 'Không tìm thấy đơn.',
  INSUFFICIENT_AVAILABLE_STOCK: 'Kho không đủ nguyên liệu. Báo quản lý kiểm tra tồn kho.',
})

import { hasFeature, hasPermission, type TenantAccess } from '../../../shared/access/tenantAccess'

/**
 * Permission constants & KDS access rules. Permissions decide, not roles.
 */
export const KITCHEN_PERMISSIONS = {
  VIEW: 'KITCHEN_VIEW',
  START_COOKING: 'KITCHEN_START_COOKING',
  MARK_READY: 'KITCHEN_MARK_READY',
  REJECT_ITEM: 'KITCHEN_REJECT_ITEM',
} as const

export const canKitchenView = (a: TenantAccess) =>
  hasFeature(a, 'KITCHEN_DISPLAY') && hasPermission(a, KITCHEN_PERMISSIONS.VIEW)
export const canStartCooking = (a: TenantAccess) =>
  canKitchenView(a) && hasPermission(a, KITCHEN_PERMISSIONS.START_COOKING)
/** Single line COOKING → READY, and "Xong cả đơn" (bulk PENDING/COOKING → READY). */
export const canMarkReady = (a: TenantAccess) =>
  canKitchenView(a) && hasPermission(a, KITCHEN_PERMISSIONS.MARK_READY)
/** Kitchen reject / report out-of-stock on PENDING or COOKING lines. */
export const canRejectKitchenItem = (a: TenantAccess) =>
  canKitchenView(a) && hasPermission(a, KITCHEN_PERMISSIONS.REJECT_ITEM)
/** Toggle menu item OUT_OF_STOCK inside the reject modal. */
export const canMarkOutOfStockFromKitchen = (a: TenantAccess) =>
  hasFeature(a, 'MENU_MANAGEMENT') && hasPermission(a, 'MENU_AVAILABILITY_UPDATE')
/** Open the quick menu availability drawer from KDS (requires MENU_VIEW + MENU_AVAILABILITY_UPDATE). */
export const canManageAvailabilityFromKitchen = (a: TenantAccess) =>
  canMarkOutOfStockFromKitchen(a) && hasPermission(a, 'MENU_VIEW')
/** Whether the user holds ORDER_CANCEL (required by backend for COOKING tracked-inventory rejection). */
export const canCancelOrder = (a: TenantAccess) => hasPermission(a, 'ORDER_CANCEL')
/** "Đã giao": READY → SERVED for a line, or every line of the order. */
export const canMarkServedFromKitchen = (a: TenantAccess) =>
  hasFeature(a, 'ORDER_MANAGEMENT') && hasPermission(a, 'ORDER_MARK_SERVED')

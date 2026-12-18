import type { QueryClient } from '@tanstack/react-query'
import type { OrderEvent } from '../../../shared/realtime/events'
import type { QueryInvalidator } from '../../../shared/realtime/queryInvalidator'
import { EventCache } from '../../../shared/realtime/eventCache'
import { TENANT_KEY_ROOT, tenantKeys } from '../../../shared/api/tenantKeys'
import { toast } from '../../../shared/ui/toast'
import { playRejectAlertChime } from '../../../shared/utils/notificationSound'
import { orderKeys } from '../api/orderKeys'
import { ordersApi } from '../api/ordersApi'
import { cacheOrderSnapshot } from '../api/orderSnapshot'
import type { Order } from '../types'

export function invalidateOrderEvent(invalidator: QueryInvalidator, scope: string, event: OrderEvent) {
  invalidator.invalidate(orderKeys.lists(scope))
  invalidator.invalidate(orderKeys.detail(scope, event.resourceId), true)
  invalidator.invalidate(orderKeys.tables(scope))
  invalidator.invalidate(orderKeys.selectedTables(scope))
  // Sơ đồ bàn (management): completion/cancel/transfer change occupancy.
  invalidator.invalidate(tenantKeys.module(scope, 'table-admin'))
  if (event.payload.tableSessionId) {
    invalidator.invalidate(orderKeys.active(scope, event.payload.tableSessionId), true)
    invalidator.invalidate(orderKeys.session(scope, event.payload.tableSessionId), true)
  }
}
export function resyncOrders(invalidator: QueryInvalidator, client: QueryClient, scope: string) {
  for (const query of client.getQueryCache().getAll()) {
    const [portal, keyScope, kind] = query.queryKey
    if (
      portal === TENANT_KEY_ROOT &&
      keyScope === scope &&
      ['orders', 'order', 'tables', 'active-order', 'session', 'selected-table', 'table-admin'].includes(String(kind))
    )
      invalidator.invalidate(query.queryKey, true)
  }
}

function findCachedTableName(client: QueryClient, scope: string, sessionId: string | null): string | null {
  if (!sessionId) return null
  const tableQueries = client.getQueriesData<{ content?: Array<{ activeSessionId?: string | null; name?: string; code?: string }> }>({
    queryKey: orderKeys.tables(scope),
  })
  for (const [, data] of tableQueries) {
    const matched = data?.content?.find((table) => table.activeSessionId === sessionId)
    if (matched) return matched.name ?? matched.code ?? null
  }
  return null
}

function formatRejectMessage(order: Order, changedItemIds: string[], tableName: string | null) {
  const idSet = new Set(changedItemIds)
  const matched =
    idSet.size > 0
      ? order.items.filter((line) => idSet.has(line.id))
      : order.items.filter((line) => line.status === 'CANCELLED' && !!line.cancelReason)
  const itemNames = matched.length > 0 ? matched.map((line) => line.itemName).join(', ') : 'món trong đơn'
  const reasons = [...new Set(matched.map((line) => line.cancelReason?.trim()).filter(Boolean) as string[])]
  const reasonText = reasons.length > 0 ? reasons.join('; ') : order.cancelReason?.trim() || 'Bếp báo hết'
  const place =
    tableName ?? (order.serviceType === 'TAKEAWAY' ? 'Mang đi' : `Đơn #${order.orderCode}`)
  const orderRef = tableName || order.serviceType === 'TAKEAWAY' ? `${place} · Đơn #${order.orderCode}` : place
  return `Bếp từ chối món ${itemNames} — ${orderRef} (Lý do: ${reasonText})`
}

/**
 * Listens for ORDER_CHANGED events containing ITEM_REJECTED on the ORDERS channel:
 * fetches latest order detail, syncs cache (version + totalAmount), plays alert chime,
 * and shows a prominent toast with a quick "Xem đơn" button.
 */
export function createItemRejectedNotifier(options: {
  client: QueryClient
  onOpenOrder: (orderId: string) => void
}) {
  const seen = new EventCache()
  let disposed = false

  return {
    push(scope: string, event: OrderEvent, isCurrent: () => boolean) {
      if (disposed || !event.payload.changes.includes('ITEM_REJECTED')) return
      if (!seen.accept(event.eventId)) return

      void ordersApi
        .detail(scope, event.resourceId)
        .then((order) => {
          if (disposed || !isCurrent()) return
          cacheOrderSnapshot(options.client, scope, order)
          const tableName = findCachedTableName(options.client, scope, order.tableSessionId)
          const message = formatRejectMessage(order, event.payload.changedOrderItemIds, tableName)
          playRejectAlertChime()
          toast.alert(message, {
            prominent: true,
            durationMs: 15_000,
            action: {
              label: 'Xem đơn',
              onClick: () => options.onOpenOrder(order.id),
            },
          })
        })
        .catch(() => {
          if (disposed || !isCurrent()) return
          playRejectAlertChime()
          toast.alert('Bếp vừa từ chối một món trong đơn. Kiểm tra lại đơn hàng để báo khách.', {
            prominent: true,
            durationMs: 15_000,
            action: {
              label: 'Xem đơn',
              onClick: () => options.onOpenOrder(event.resourceId),
            },
          })
        })
    },
    reset() {
      seen.clear()
    },
    dispose() {
      disposed = true
      seen.clear()
    },
  }
}

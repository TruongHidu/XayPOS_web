import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTenantAccess } from '../../../shared/access/useTenantAccess'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { Notice } from '../../../shared/ui/Display'
import { SearchInput } from '../../../shared/ui/FilterBar'
import { Icon } from '../../../shared/ui/Icon'
import { Tabs } from '../../../shared/ui/Tabs'
import { toast } from '../../../shared/ui/toast'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../shared/components/AdminUi'
import { tenantError } from '../../../shared/errors/tenantErrorMessages'
import { playNewTicketChime } from '../../../shared/utils/notificationSound'
import { menuAdminApi, menuKeys } from '../../menu/api/menuAdminApi'
import { orderKeys } from '../../order/api/orderKeys'
import { ordersApi } from '../../order/api/ordersApi'
import { cacheOrderSnapshot } from '../../order/api/orderSnapshot'
import type { Order } from '../../order/types'
import { KitchenAvailabilityDrawer } from '../components/KitchenAvailabilityDrawer'
import { KitchenRejectDialog } from '../components/KitchenRejectDialog'
import { useKitchenQueue } from '../hooks/useKitchenQueue'
import {
  canCancelOrder,
  canManageAvailabilityFromKitchen,
  canMarkOutOfStockFromKitchen,
  canMarkReady,
  canMarkServedFromKitchen,
  canRejectKitchenItem,
  canStartCooking,
} from '../policies/kitchenAccessPolicy'
import type { KitchenItem } from '../schemas'
import {
  formatQty,
  groupTickets,
  resolveKitchenRejectError,
  sentAt,
  shortOrderCode,
  summarizeDishes,
  urgencyOf,
  waitedFullLabel,
  waitedLabel,
  type KitchenTicket,
} from '../utils/kitchenModel'
import '../kitchen.css'

type View = 'todo' | 'ready' | 'all'
type Layout = 'orders' | 'dishes'
type Action =
  | { kind: 'start' | 'ready' | 'served'; item: KitchenItem; version: number }
  | { kind: 'all-ready' | 'all-served'; ticket: KitchenTicket }

const SOUND_KEY = 'pos_kitchen_sound'

/**
 * Màn hình bếp (KDS): tickets per order in arrival order, or a per-dish
 * summary of what to cook. Lines move PENDING → COOKING → READY → SERVED
 * or can be rejected/marked out of stock by kitchen staff.
 */
export function KitchenPage() {
  const { access, scope } = useTenantAccess()
  const client = useQueryClient()
  const queue = useKitchenQueue()
  const [view, setView] = useState<View>('todo')
  const [layout, setLayout] = useState<Layout>('orders')
  const [search, setSearch] = useState('')
  const [confirm, setConfirm] = useState<Action | null>(null)
  const [rejectTarget, setRejectTarget] = useState<KitchenItem | null>(null)
  const [rejectError, setRejectError] = useState<string | null>(null)
  const [availabilityDrawer, setAvailabilityDrawer] = useState<{ open: boolean; search?: string }>({ open: false })
  const [now, setNow] = useState(() => Date.now())
  const [versions, setVersions] = useState(() => new Map<string, number>())
  const [sound, setSound] = useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) === 'on'
    } catch {
      return false
    }
  })
  const seen = useRef<Set<string> | null>(null)

  const allowReject = canRejectKitchenItem(access)
  const allowMarkOutOfStock = canMarkOutOfStockFromKitchen(access)
  const allowAvailabilityDrawer = canManageAvailabilityFromKitchen(access)
  const hasOrderCancel = canCancelOrder(access)

  // Light query to display the badge count of OUT_OF_STOCK dishes in the KDS header.
  const oosCountQuery = useQuery({
    queryKey: menuKeys.itemList(scope, {
      q: '',
      groupId: '',
      active: 'true',
      availabilityStatus: 'OUT_OF_STOCK',
      page: 0,
      sortBy: 'name',
      direction: 'asc',
    }),
    queryFn: ({ signal }) =>
      menuAdminApi.items(
        scope!,
        {
          q: '',
          groupId: '',
          active: 'true',
          availabilityStatus: 'OUT_OF_STOCK',
          page: 0,
          sortBy: 'name',
          direction: 'asc',
        },
        signal,
      ),
    enabled: !!scope && allowAvailabilityDrawer,
    staleTime: 30_000,
  })
  const outOfStockCount = oosCountQuery.data?.totalElements ?? 0

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  // Chime when a line we have not seen before arrives (not on first load).
  useEffect(() => {
    if (queue.loading) return
    const ids = new Set(queue.items.filter((item) => item.itemStatus === 'PENDING').map((item) => item.orderItemId))
    const previous = seen.current
    seen.current = ids
    if (!previous) return
    const fresh = [...ids].filter((id) => !previous.has(id)).length
    if (fresh > 0) {
      if (sound) playNewTicketChime()
      toast.info(`Có ${fresh} món mới vào bếp.`)
    }
  }, [queue.items, queue.loading, sound])

  const action = useMutation({
    mutationFn: async (input: Action): Promise<Order> => {
      if (!scope) throw new Error('ORDER_ACCESS_CHANGED')
      switch (input.kind) {
        case 'start':
          return ordersApi.startCooking(scope, input.item.orderId, input.item.orderItemId, input.version)
        case 'ready':
          return ordersApi.markReady(scope, input.item.orderId, input.item.orderItemId, input.version)
        case 'served':
          return ordersApi.markServed(scope, input.item.orderId, input.item.orderItemId, input.version)
        case 'all-ready':
          return ordersApi.markAllReady(scope, input.ticket.orderId, input.ticket.orderVersion)
        case 'all-served':
          return ordersApi.markAllServed(scope, input.ticket.orderId, input.ticket.orderVersion)
      }
    },
    onSuccess: (order, input) => {
      cacheOrderSnapshot(client, scope, order)
      // Other lines of the same order still carry the old version until the queue refetches.
      setVersions((current) => new Map(current).set(order.id, Math.max(order.version, current.get(order.id) ?? 0)))
      void client.invalidateQueries({ queryKey: orderKeys.kitchens(scope) })
      void client.invalidateQueries({ queryKey: orderKeys.lists(scope) })
      setConfirm(null)
      if (input.kind === 'all-served' || input.kind === 'served')
        toast.success(`Đã giao món cho ${'ticket' in input ? input.ticket.seating : (input.item.tableName ?? 'khách')}.`)
    },
    onError: (error) => {
      toast.error(tenantError(error).message)
      void queue.refetch()
    },
  })

  const rejectMutation = useMutation({
    mutationFn: async (input: { item: KitchenItem; reason: string; markOutOfStock: boolean }): Promise<Order> => {
      if (!scope) throw new Error('ORDER_ACCESS_CHANGED')
      return ordersApi.rejectLine(scope, input.item.orderId, input.item.orderItemId, {
        expectedOrderVersion: versionOf(input.item),
        reason: input.reason,
        markOutOfStock: input.markOutOfStock,
      })
    },
    onSuccess: (order, input) => {
      cacheOrderSnapshot(client, scope, order)
      setVersions((current) => new Map(current).set(order.id, Math.max(order.version, current.get(order.id) ?? 0)))
      void client.invalidateQueries({ queryKey: orderKeys.kitchens(scope) })
      void client.invalidateQueries({ queryKey: orderKeys.lists(scope) })
      if (input.markOutOfStock) {
        void client.invalidateQueries({ queryKey: menuKeys.items(scope) })
        void client.invalidateQueries({ queryKey: orderKeys.menus(scope) })
      }
      setRejectTarget(null)
      setRejectError(null)
      const parts = [`Đã từ chối món "${input.item.itemName}".`]
      if (input.markOutOfStock) parts.push('Đã chuyển món sang Tạm hết hàng.')
      if (order.status === 'CANCELLED') parts.push('Đơn không còn món nào nên đã chuyển sang Đã hủy.')
      toast.success(parts.join(' '))
    },
    onError: (error, input) => {
      const resolved = resolveKitchenRejectError(error, {
        itemStatus: input.item.itemStatus,
        markOutOfStock: input.markOutOfStock,
        hasOrderCancel,
        hasMenuAvailability: allowMarkOutOfStock,
      })
      if (resolved.shouldRefetch) {
        void queue.refetch()
      }
      if (resolved.closeDialog) {
        setRejectTarget(null)
        setRejectError(null)
        toast.error(resolved.message)
      } else {
        setRejectError(resolved.message)
      }
    },
  })

  const versionOf = (item: KitchenItem) => Math.max(item.orderVersion, versions.get(item.orderId) ?? 0)
  const busyOrder =
    action.isPending && action.variables
      ? 'ticket' in action.variables
        ? action.variables.ticket.orderId
        : action.variables.item.orderId
      : rejectMutation.isPending && rejectMutation.variables
        ? rejectMutation.variables.item.orderId
        : null

  const needle = search.trim().toLowerCase()
  const visibleItems = useMemo(
    () =>
      queue.items.filter((item) => {
        if (view === 'todo' && item.itemStatus === 'READY') return false
        if (view === 'ready' && item.itemStatus !== 'READY') return false
        if (!needle) return true
        return [item.itemName, item.orderCode, item.tableName ?? '', item.tableCode ?? '', item.note ?? ''].some(
          (text) => text.toLowerCase().includes(needle),
        )
      }),
    [queue.items, view, needle],
  )
  const tickets = useMemo(() => groupTickets(visibleItems, versions), [visibleItems, versions])
  // Progress counts every line of the order, not only the ones the current filter shows.
  const progress = useMemo(() => {
    const counts = new Map<string, { ready: number; total: number }>()
    for (const item of queue.items) {
      const count = counts.get(item.orderId) ?? { ready: 0, total: 0 }
      count.total++
      if (item.itemStatus === 'READY') count.ready++
      counts.set(item.orderId, count)
    }
    return counts
  }, [queue.items])
  const dishes = useMemo(() => summarizeDishes(visibleItems), [visibleItems])
  const todo = queue.items.filter((item) => item.itemStatus !== 'READY').length
  const ready = queue.items.length - todo

  const toggleSound = () =>
    setSound((value) => {
      const next = !value
      try {
        localStorage.setItem(SOUND_KEY, next ? 'on' : 'off')
      } catch {
        // ignore
      }
      if (next) playNewTicketChime()
      return next
    })

  const fullScreen = () => {
    const root = document.documentElement
    if (document.fullscreenElement) void document.exitFullscreen()
    else void root.requestFullscreen?.()
  }

  return (
    <div className="ui-page kds">
      <header className="kds-header">
        <div className="kds-header-title">
          <h1>Màn hình bếp</h1>
          <p className="ui-muted-cell">
            {queue.updatedAt
              ? `Cập nhật lúc ${new Date(queue.updatedAt).toLocaleTimeString('vi-VN')}`
              : 'Món đã gửi bếp, theo thứ tự vào trước làm trước.'}
          </p>
        </div>
        <div className="kds-header-actions">
          {allowAvailabilityDrawer && (
            <button
              type="button"
              className={`button button-small ${outOfStockCount > 0 ? 'button-danger' : 'button-ghost'}`}
              onClick={() => setAvailabilityDrawer({ open: true })}
            >
              <Icon name="menu" size={15} />
              <span>Tình trạng món</span>
              {outOfStockCount > 0 && <span className="kds-header-badge">{outOfStockCount}</span>}
            </button>
          )}
          <button
            type="button"
            className={`button button-small ${sound ? 'button-secondary' : 'button-ghost'}`}
            aria-pressed={sound}
            onClick={toggleSound}
          >
            <Icon name="bell" size={15} /> {sound ? 'Tắt âm báo' : 'Bật âm báo'}
          </button>
          <button type="button" className="button button-small button-ghost" onClick={fullScreen}>
            Toàn màn hình
          </button>
          <button
            type="button"
            className="button button-small button-ghost"
            disabled={queue.fetching}
            onClick={() => void queue.refetch()}
          >
            <Icon name="refresh" size={15} className={queue.fetching ? 'kds-spin' : undefined} /> Tải lại
          </button>
        </div>
      </header>

      <div className="kds-toolbar">
        <Tabs<View>
          label="Lọc món"
          items={[
            { id: 'todo', label: `Cần làm (${todo})` },
            { id: 'ready', label: `Chờ giao (${ready})` },
            { id: 'all', label: `Tất cả (${queue.items.length})` },
          ]}
          active={view}
          onChange={setView}
        />
        <div className="kds-toolbar-right">
          <SearchInput value={search} onChange={setSearch} placeholder="Tìm món, mã đơn, bàn…" delayMs={150} />
          <div className="kds-layout" role="group" aria-label="Cách xem">
            <button type="button" aria-pressed={layout === 'orders'} onClick={() => setLayout('orders')}>
              Theo đơn
            </button>
            <button type="button" aria-pressed={layout === 'dishes'} onClick={() => setLayout('dishes')}>
              Theo món
            </button>
          </div>
        </div>
      </div>

      {queue.truncated && <Notice tone="warning">Hàng đợi rất dài, chỉ hiện 500 món đầu mỗi trạng thái.</Notice>}

      {queue.loading ? (
        <LoadingSkeleton rows={6} />
      ) : queue.error && queue.items.length === 0 ? (
        <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={view === 'ready' ? 'Không có món chờ giao' : 'Bếp đã xử lý hết món'}
          description={needle ? 'Không có món phù hợp từ khóa.' : 'Món mới sẽ tự hiện ở đây khi được gửi bếp.'}
        />
      ) : layout === 'dishes' ? (
        <div className="kds-dishes">
          {dishes.length === 0 ? (
            <EmptyState title="Không còn món cần nấu" description="Các món còn lại đang chờ giao." />
          ) : (
            dishes.map((dish) => (
              <div key={dish.key} className={`kds-dish kds-${urgencyOf(now - dish.oldestSentAt)}`}>
                <strong className="kds-dish-qty">{formatQty(dish.pending + dish.cooking)}</strong>
                <div className="kds-dish-body">
                  <div className="kds-dish-head">
                    <div className="kds-dish-name">
                      {dish.name} <span className="ui-muted-cell">({dish.unit})</span>
                    </div>
                    {allowAvailabilityDrawer && (
                      <button
                        type="button"
                        className="kds-dish-oos-link"
                        onClick={() => setAvailabilityDrawer({ open: true, search: dish.name })}
                      >
                        Báo hết món
                      </button>
                    )}
                  </div>
                  <div className="kds-dish-stats ui-muted-cell">
                    {dish.cooking > 0 && (
                      <span className="kds-dish-pill kds-dish-pill-cooking">{formatQty(dish.cooking)} đang nấu</span>
                    )}
                    {dish.pending > 0 && (
                      <span className="kds-dish-pill kds-dish-pill-pending">{formatQty(dish.pending)} chờ nấu</span>
                    )}
                    <span title={waitedFullLabel(now - dish.oldestSentAt)}>
                      chờ lâu nhất {waitedLabel(now - dish.oldestSentAt)}
                    </span>
                  </div>
                  {dish.notes.length > 0 && (
                    <div className="kds-dish-notes">
                      {dish.notes.map((note, idx) => (
                        <div key={`${note}-${idx}`} className="kds-note">
                          {note}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="kds-tickets">
          {tickets.map((ticket) => {
            const waited = now - ticket.firstSentAt
            const unfinished = ticket.items.some((item) => item.itemStatus !== 'READY')
            const counts = progress.get(ticket.orderId) ?? { ready: 0, total: ticket.items.length }
            const busy = busyOrder === ticket.orderId
            const pct = counts.total > 0 ? Math.round((counts.ready / counts.total) * 100) : 0
            return (
              <article
                key={ticket.orderId}
                className={`kds-ticket kds-${urgencyOf(waited)}`}
                aria-label={`${ticket.seating} ${ticket.orderCode}`}
              >
                <header>
                  <div className="kds-ticket-title">
                    <div className="kds-ticket-seating-row">
                      <strong>{ticket.seating}</strong>
                      <span
                        className={`kds-service-tag ${ticket.serviceType === 'TAKEAWAY' ? 'is-takeaway' : 'is-dinein'}`}
                      >
                        {ticket.serviceType === 'TAKEAWAY' ? 'Mang đi' : 'Tại bàn'}
                      </span>
                    </div>
                    <span className="kds-order-code" title={ticket.orderCode}>
                      {shortOrderCode(ticket.orderCode)}
                    </span>
                  </div>
                  <span className="kds-wait" title={waitedFullLabel(waited)}>
                    {waitedLabel(waited)}
                  </span>
                </header>
                <ul>
                  {ticket.items.map((item) => (
                    <li key={item.orderItemId} className={`kds-line kds-line-${item.itemStatus.toLowerCase()}`}>
                      <div className="kds-line-main">
                        <span className="kds-line-qty">{formatQty(item.quantity)}</span>
                        <div className="kds-line-info">
                          <div className="kds-line-name-row">
                            <span className="kds-line-name">{item.itemName}</span>
                            <span className="ui-muted-cell kds-line-unit">{item.unit}</span>
                          </div>
                          {item.note && <span className="kds-note">{item.note}</span>}
                        </div>
                      </div>
                      <LineAction
                        item={item}
                        disabled={busy}
                        canStart={canStartCooking(access)}
                        canReady={canMarkReady(access)}
                        canServe={canMarkServedFromKitchen(access)}
                        canReject={allowReject}
                        onAction={(kind) => {
                          const input = { kind, item, version: versionOf(item) } as Action
                          if (kind === 'ready') setConfirm(input)
                          else action.mutate(input)
                        }}
                        onReject={() => {
                          setRejectError(null)
                          setRejectTarget(item)
                        }}
                        waitedSince={now - sentAt(item)}
                      />
                    </li>
                  ))}
                </ul>
                <footer>
                  <div className="kds-progress">
                    <span className="ui-muted-cell">
                      {counts.ready}/{counts.total} món đã xong
                    </span>
                    <div className="kds-progress-bar" aria-hidden="true">
                      <span style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="ui-inline-actions">
                    {unfinished && canMarkReady(access) && (
                      <button
                        type="button"
                        className="button button-small button-secondary"
                        disabled={busy}
                        onClick={() => setConfirm({ kind: 'all-ready', ticket })}
                      >
                        Xong cả đơn
                      </button>
                    )}
                    {!unfinished && canMarkServedFromKitchen(access) && (
                      <button
                        type="button"
                        className="button button-small button-primary"
                        disabled={busy}
                        onClick={() => action.mutate({ kind: 'all-served', ticket })}
                      >
                        Đã giao cả đơn
                      </button>
                    )}
                  </div>
                </footer>
              </article>
            )
          })}
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title={
            confirm.kind === 'all-ready'
              ? `Xong cả đơn ${shortOrderCode(confirm.ticket.orderCode)}?`
              : 'Xác nhận món đã xong?'
          }
          confirmLabel="Xác nhận đã xong"
          message={
            confirm.kind === 'all-ready'
              ? 'Tất cả món chưa xong của đơn (kể cả món chưa bắt đầu nấu) sẽ chuyển sang Đã xong cùng lúc.'
              : 'item' in confirm
                ? `${formatQty(confirm.item.quantity)} ${confirm.item.unit} · ${confirm.item.itemName}. Xác nhận hoàn thành toàn bộ số lượng của dòng này.`
                : ''
          }
          busy={action.isPending}
          onConfirm={() => action.mutate(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}

      {rejectTarget && (
        <KitchenRejectDialog
          key={rejectTarget.orderItemId}
          item={rejectTarget}
          canMarkOutOfStock={allowMarkOutOfStock}
          busy={rejectMutation.isPending}
          error={rejectError}
          onConfirm={({ reason, markOutOfStock }) =>
            rejectMutation.mutate({ item: rejectTarget, reason, markOutOfStock })
          }
          onCancel={() => {
            setRejectTarget(null)
            setRejectError(null)
          }}
        />
      )}

      {availabilityDrawer.open && (
        <KitchenAvailabilityDrawer
          initialSearch={availabilityDrawer.search}
          onClose={() => setAvailabilityDrawer({ open: false })}
        />
      )}
    </div>
  )
}

function LineAction({
  item,
  disabled,
  canStart,
  canReady,
  canServe,
  canReject,
  onAction,
  onReject,
  waitedSince,
}: {
  item: KitchenItem
  disabled: boolean
  canStart: boolean
  canReady: boolean
  canServe: boolean
  canReject: boolean
  onAction: (kind: 'start' | 'ready' | 'served') => void
  onReject: () => void
  waitedSince: number
}) {
  const showReject = canReject && (item.itemStatus === 'PENDING' || item.itemStatus === 'COOKING')

  const primary =
    item.itemStatus === 'PENDING' ? (
      canStart ? (
        <button
          type="button"
          className="button button-small button-secondary"
          disabled={disabled}
          onClick={() => onAction('start')}
        >
          Bắt đầu nấu
        </button>
      ) : (
        <span className="kds-status">Chờ nấu · {waitedLabel(waitedSince)}</span>
      )
    ) : item.itemStatus === 'COOKING' ? (
      canReady ? (
        <button
          type="button"
          className="button button-small button-primary"
          disabled={disabled}
          onClick={() => onAction('ready')}
        >
          Đã xong
        </button>
      ) : (
        <span className="kds-status">Đang nấu</span>
      )
    ) : canServe ? (
      <button
        type="button"
        className="button button-small button-ghost"
        disabled={disabled}
        onClick={() => onAction('served')}
      >
        Đã giao
      </button>
    ) : (
      <span className="kds-status kds-status-ready">Chờ giao</span>
    )

  return (
    <div className="kds-line-actions">
      {showReject && (
        <button
          type="button"
          className="button button-small kds-reject-btn"
          disabled={disabled}
          title="Từ chối / Báo hết món"
          aria-label={`Báo hết / Từ chối ${item.itemName}`}
          onClick={onReject}
        >
          Báo hết
        </button>
      )}
      {primary}
    </div>
  )
}

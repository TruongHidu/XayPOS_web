import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { HttpResponse, http } from 'msw'
import { KitchenPage } from '../features/kitchen/pages/KitchenPage'
import { shortOrderCode, waitedLabel } from '../features/kitchen/utils/kitchenModel'
import type { KitchenItem } from '../features/kitchen/schemas'
import { OrderDetailModal } from '../features/order/components/OrderDetailModal'
import { lineCancellable } from '../features/order/policies/orderActionPolicy'
import { ordersApi } from '../features/order/api/ordersApi'
import { orderKeys } from '../features/order/api/orderKeys'
import { groupPermissions, permissionName } from '../features/staff/utils/staffLabels'
import { StaffRealtimeBoundary } from '../portals/app/StaffRealtimeBoundary'
import { parseRealtimeEvent } from '../shared/realtime/events'
import { RealtimeRuntime } from '../shared/realtime/runtime'
import { queryClient } from '../shared/api/queryClient'
import { Toaster } from '../shared/ui/Toaster'
import { useToastStore } from '../shared/ui/toast'
import { base, failure, ids, makeOrder, orderFixture, orderHandlers, page, resetOrderTest, seedOrderAccess } from './orderFixtures'
import { mids, renderPage, resetTenant, seedTenant } from './managementFixtures'
import { FakeTransportFactory, settle } from './realtimeFixtures'
import { server } from './server'

afterEach(() => {
  cleanup()
  resetTenant()
  resetOrderTest()
  useToastStore.getState().clear()
})

const makeKitchenItem = (overrides: Partial<KitchenItem> = {}): KitchenItem => ({
  orderId: mids.order,
  orderCode: 'OD-5E5BED9E9C44450991D33952E6EB464F',
  orderVersion: 7,
  orderItemId: mids.line,
  itemName: 'Phở bò tái',
  quantity: 2,
  unit: 'tô',
  note: 'Ít hành',
  itemStatus: 'PENDING',
  serviceType: 'DINE_IN',
  createdAt: '2026-11-16T01:00:00Z',
  sentToKitchenAt: '2026-11-16T01:01:00Z',
  sessionId: mids.session,
  tableId: mids.table,
  tableCode: 'B02',
  tableName: 'Bàn 2',
  ...overrides,
})

describe('kitchen model formatting & permission labels', () => {
  it('shortens long UUID order codes and formats long elapsed wait times compactly', () => {
    expect(shortOrderCode('OD-5E5BED9E9C44450991D33952E6EB464F')).toBe('OD-5E5B…EB464F')
    expect(shortOrderCode('OD-2026-001')).toBe('OD-2026-001')
    expect(waitedLabel(30_000)).toBe('Vừa xong')
    expect(waitedLabel(12 * 60_000)).toBe('12 phút')
    expect(waitedLabel((2 * 60 + 5) * 60_000)).toBe('2g 05p')
    expect(waitedLabel((152 * 60 + 41) * 60_000)).toBe('6 ngày 8g')
  })

  it('maps KITCHEN_REJECT_ITEM in Vietnamese under the Bếp permission group', () => {
    const item = { code: 'KITCHEN_REJECT_ITEM', name: 'Kitchen reject item', module: 'KITCHEN', description: null }
    expect(permissionName(item)).toBe('Từ chối / báo hết món tại bếp')
    const grouped = groupPermissions([item])
    expect(grouped).toHaveLength(1)
    expect(grouped[0].label).toBe('Bếp')
  })

  it('allows lineCancellable for PENDING and COOKING on UNPAID orders only', () => {
    const order = makeOrder({ status: 'PREPARING', confirmedAt: '2026-10-08T00:00:00Z', paymentStatus: 'UNPAID' })
    expect(lineCancellable(order, { ...order.items[0], status: 'PENDING' })).toBe(true)
    expect(lineCancellable(order, { ...order.items[0], status: 'COOKING' })).toBe(true)
    expect(lineCancellable(order, { ...order.items[0], status: 'READY' })).toBe(false)
    expect(lineCancellable(order, { ...order.items[0], status: 'SERVED' })).toBe(false)
    expect(lineCancellable(order, { ...order.items[0], status: 'CANCELLED' })).toBe(false)
    const paid = makeOrder({ status: 'PREPARING', paymentStatus: 'PAID', paidAmount: order.totalAmount })
    expect(lineCancellable(paid, { ...paid.items[0], status: 'COOKING' })).toBe(false)
  })
})

describe('KDS reject workflow (Phương án A1)', () => {
  const kitchenPerms = [
    'KITCHEN_VIEW',
    'KITCHEN_START_COOKING',
    'KITCHEN_MARK_READY',
    'KITCHEN_REJECT_ITEM',
    'MENU_VIEW',
    'MENU_AVAILABILITY_UPDATE',
  ]
  const kitchenFeatures = ['KITCHEN_DISPLAY', 'MENU_MANAGEMENT', 'ORDER_MANAGEMENT']

  it('rejects a PENDING item with markOutOfStock=true, toggles preset defaults, and hides reject on READY', async () => {
    seedTenant({ role: 'KITCHEN', permissions: kitchenPerms, features: kitchenFeatures })
    const sent: unknown[] = []
    server.use(
      http.get(base + '/kitchen/items', ({ request }) => {
        const status = new URL(request.url).searchParams.get('status')
        if (status === 'PENDING') return HttpResponse.json(page([makeKitchenItem()]))
        if (status === 'READY')
          return HttpResponse.json(
            page([
              makeKitchenItem({
                orderItemId: '99999999-0000-4000-8000-000000000099',
                itemName: 'Trà đá',
                itemStatus: 'READY',
              }),
            ]),
          )
        return HttpResponse.json(page([]))
      }),
      http.get(base + '/menu/items', () => HttpResponse.json(page([]))),
      http.post(base + '/orders/:orderId/items/:itemId/reject', async ({ request }) => {
        sent.push(await request.json())
        return HttpResponse.json({
          ...orderFixture(),
          id: mids.order,
          status: 'CANCELLED',
          totalAmount: 0,
          version: 8,
          items: [{ ...orderFixture().items[0], id: mids.line, status: 'CANCELLED', cancelReason: 'Hết nguyên liệu' }],
        })
      }),
    )

    const user = userEvent.setup()
    renderPage(
      <>
        <KitchenPage />
        <Toaster />
      </>,
      { path: '/app/kitchen' },
    )

    const ticket = await screen.findByRole('article', { name: /Bàn 2 OD-5E5BED/ })
    await user.click(within(ticket).getByRole('button', { name: 'Báo hết / Từ chối Phở bò tái' }))

    const dialog = await screen.findByRole('dialog')
    const oosCheckbox = within(dialog).getByRole('checkbox', { name: /Đánh dấu món tạm hết hàng/ })
    expect(oosCheckbox).toBeChecked()

    // Switching to "Sự cố chế biến" auto-unchecks markOutOfStock; switching back to "Hết nguyên liệu" re-checks it.
    await user.click(within(dialog).getByRole('radio', { name: 'Sự cố chế biến' }))
    expect(oosCheckbox).not.toBeChecked()
    await user.click(within(dialog).getByRole('radio', { name: 'Hết nguyên liệu' }))
    expect(oosCheckbox).toBeChecked()

    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận từ chối' }))

    await waitFor(() =>
      expect(sent).toEqual([{ expectedOrderVersion: 7, reason: 'Hết nguyên liệu', markOutOfStock: true }]),
    )
    expect(await screen.findByText(/Đã chuyển món sang Tạm hết hàng/)).toBeInTheDocument()

    // Switch to READY tab -> reject button must not be shown
    await user.click(screen.getByRole('tab', { name: /Chờ giao/ }))
    expect(await screen.findByText('Trà đá')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Báo hết/ })).not.toBeInTheDocument()
  })

  it('shows exact 403 guidance when KITCHEN rejects a COOKING tracked item without ORDER_CANCEL, and hides OOS checkbox when denied', async () => {
    // User has KITCHEN_REJECT_ITEM, NO ORDER_CANCEL, and MENU_AVAILABILITY_UPDATE is DENIED
    seedTenant({
      role: 'KITCHEN',
      permissions: ['KITCHEN_VIEW', 'KITCHEN_REJECT_ITEM'],
      features: ['KITCHEN_DISPLAY', 'MENU_MANAGEMENT'],
    })
    server.use(
      http.get(base + '/kitchen/items', ({ request }) => {
        const status = new URL(request.url).searchParams.get('status')
        return HttpResponse.json(page(status === 'COOKING' ? [makeKitchenItem({ itemStatus: 'COOKING' })] : []))
      }),
      http.post(base + '/orders/:orderId/items/:itemId/reject', () => failure('FORBIDDEN', 403)),
    )

    const user = userEvent.setup()
    renderPage(<KitchenPage />, { path: '/app/kitchen' })

    const ticket = await screen.findByRole('article', { name: /Bàn 2/ })
    await user.click(within(ticket).getByRole('button', { name: /Báo hết \/ Từ chối/ }))

    const dialog = await screen.findByRole('dialog')
    // COOKING loss warning is visible
    expect(within(dialog).getByText(/nguyên liệu đã xuất sẽ được ghi nhận là hao hụt/i)).toBeInTheDocument()
    // Checkbox hidden because MENU_AVAILABILITY_UPDATE is denied
    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận từ chối' }))
    expect(
      await within(dialog).findByText(
        /Món này đang chế biến và đã trừ nguyên liệu trong kho\. Vui lòng báo Quản lý hoặc Chủ quán xác nhận hủy\./,
      ),
    ).toBeInTheDocument()
  })

  it('refetches KDS queue on 409 CONCURRENT_ORDER_UPDATE during reject', async () => {
    seedTenant({ role: 'KITCHEN', permissions: ['KITCHEN_VIEW', 'KITCHEN_REJECT_ITEM'], features: ['KITCHEN_DISPLAY'] })
    let kitchenFetches = 0
    server.use(
      http.get(base + '/kitchen/items', ({ request }) => {
        const status = new URL(request.url).searchParams.get('status')
        if (status === 'PENDING') {
          kitchenFetches++
          return HttpResponse.json(page([makeKitchenItem()]))
        }
        return HttpResponse.json(page([]))
      }),
      http.post(base + '/orders/:orderId/items/:itemId/reject', () => failure('CONCURRENT_ORDER_UPDATE', 409)),
    )

    const user = userEvent.setup()
    renderPage(
      <>
        <KitchenPage />
        <Toaster />
      </>,
      { path: '/app/kitchen' },
    )

    const ticket = await screen.findByRole('article', { name: /Bàn 2/ })
    const before = kitchenFetches
    await user.click(within(ticket).getByRole('button', { name: /Báo hết \/ Từ chối/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xác nhận từ chối' }))

    await waitFor(() => expect(kitchenFetches).toBeGreaterThan(before))
    expect(await screen.findByText(/Đơn vừa có thay đổi mới/)).toBeInTheDocument()
  })

  it('lets KITCHEN staff reopen an OUT_OF_STOCK dish from the KDS availability drawer without MENU_UPDATE', async () => {
    seedTenant({ role: 'KITCHEN', permissions: kitchenPerms, features: kitchenFeatures })
    const patched: unknown[] = []
    server.use(
      http.get(base + '/kitchen/items', () => HttpResponse.json(page([]))),
      http.get(base + '/menu/items', () =>
        HttpResponse.json(
          page([
            {
              id: mids.item,
              groupId: null,
              group: null,
              sku: null,
              name: 'Phở bò tái',
              baseUnit: 'tô',
              description: null,
              imageUrl: null,
              salePrice: 55000,
              costPrice: 0,
              costConfigured: false,
              active: true,
              availabilityStatus: 'OUT_OF_STOCK',
              sellable: false,
              trackInventory: false,
              recipeEnabled: false,
              version: 4,
              createdAt: '2026-11-16T01:00:00Z',
              updatedAt: '2026-11-16T01:00:00Z',
            },
          ]),
        ),
      ),
      http.patch(base + '/menu/items/:id/availability', async ({ request }) => {
        patched.push(await request.json())
        return HttpResponse.json({
          id: mids.item,
          groupId: null,
          group: null,
          sku: null,
          name: 'Phở bò tái',
          baseUnit: 'tô',
          description: null,
          imageUrl: null,
          salePrice: 55000,
          costPrice: 0,
          costConfigured: false,
          active: true,
          availabilityStatus: 'AVAILABLE',
          sellable: true,
          trackInventory: false,
          recipeEnabled: false,
          version: 5,
          createdAt: '2026-11-16T01:00:00Z',
          updatedAt: '2026-11-16T01:05:00Z',
        })
      }),
    )

    const user = userEvent.setup()
    renderPage(
      <>
        <KitchenPage />
        <Toaster />
      </>,
      { path: '/app/kitchen' },
    )

    await user.click(await screen.findByRole('button', { name: /Tình trạng món/ }))
    const drawer = await screen.findByRole('dialog', { name: 'Tình trạng món trên thực đơn' })
    await user.click(within(drawer).getByRole('button', { name: 'Mở bán lại' }))
    await waitFor(() => expect(patched).toEqual([{ availabilityStatus: 'AVAILABLE', expectedVersion: 4 }]))
  })
})

describe('OrderDetailModal COOKING cancellation & realtime ITEM_REJECTED alert', () => {
  it('shows Hủy món on COOKING lines in OrderDetailModal with loss warning and renders cancelReason', async () => {
    seedOrderAccess(['ORDER_VIEW', 'ORDER_CANCEL'])
    const cookingOrder = makeOrder({
      status: 'PREPARING',
      confirmedAt: '2026-10-08T00:00:00Z',
      paymentStatus: 'UNPAID',
      items: [
        { ...orderFixture().items[0], id: ids.line, itemName: 'Bún bò Huế', status: 'COOKING' },
        {
          ...orderFixture().items[0],
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          itemName: 'Gỏi cuốn',
          status: 'CANCELLED',
          cancelReason: 'Hết tôm tươi',
        },
      ],
    })
    const cancelCalls: unknown[] = []
    server.use(
      http.get(base + '/orders/:id', () => HttpResponse.json(cookingOrder)),
      http.post(base + '/orders/:id/items/:lineId/cancel', async ({ request }) => {
        cancelCalls.push(await request.json())
        return HttpResponse.json({
          ...cookingOrder,
          version: cookingOrder.version + 1,
          items: [
            { ...cookingOrder.items[0], status: 'CANCELLED', cancelReason: 'Khách đổi món' },
            cookingOrder.items[1],
          ],
        })
      }),
      ...orderHandlers,
    )

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <OrderDetailModal orderId={ids.order} onClose={() => undefined} />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Lý do: Hết tôm tươi')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hủy món' }))
    expect(
      await screen.findByText(/Món đang chế biến — nếu có theo dõi tồn kho, nguyên liệu đã xuất sẽ được tính là hao hụt/),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText('Lý do hủy'), 'Khách đổi món')
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }))

    await waitFor(() => expect(cancelCalls).toEqual([{ expectedVersion: 5, reason: 'Khách đổi món' }]))
  })

  it('parses ITEM_REJECTED realtime event, fetches latest order, updates cache, and opens order from toast CTA', async () => {
    const scope = seedOrderAccess()
    const fake = new FakeTransportFactory()
    const runtime = new RealtimeRuntime(fake.factory, () => 0.5)

    const updatedOrder = makeOrder({
      status: 'PREPARING',
      version: 8,
      totalAmount: 45000,
      items: [
        {
          ...orderFixture().items[0],
          id: ids.line,
          itemName: 'Phở bò đặc biệt',
          status: 'CANCELLED',
          cancelReason: 'Hết thịt nạm',
        },
      ],
    })
    server.use(
      http.get(base + '/orders/:id', () => HttpResponse.json(updatedOrder)),
      ...orderHandlers,
    )

    const eventPayload = {
      eventId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      type: 'ORDER_CHANGED' as const,
      schemaVersion: 1 as const,
      resourceType: 'ORDER' as const,
      resourceId: ids.order,
      resourceVersion: 8,
      occurredAt: '2026-10-20T08:00:00Z',
      payload: {
        orderStatus: 'PREPARING' as const,
        tableSessionId: null,
        changes: ['ITEM_REJECTED', 'ITEM_CANCELLED'] as const,
        changedOrderItemIds: [ids.line],
        newKitchenItemIds: [],
      },
    }
    expect(parseRealtimeEvent(JSON.stringify(eventPayload))).not.toBeNull()

    function LocationSpy() {
      const loc = useLocation()
      return <div data-testid="current-path">{loc.pathname}</div>
    }

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/app/orders']}>
          <StaffRealtimeBoundary runtime={runtime} enabled={true}>
            <Routes>
              <Route path="*" element={<LocationSpy />} />
            </Routes>
            <Toaster />
          </StaffRealtimeBoundary>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => expect(fake.clients).toHaveLength(1))
    act(() => fake.latest.connect())
    act(() => fake.latest.emit('orders', eventPayload))

    expect(
      await screen.findByText(/Bếp từ chối món Phở bò đặc biệt.*Lý do: Hết thịt nạm/),
    ).toBeInTheDocument()

    // Order snapshot cache is updated with the new version & totalAmount
    expect(queryClient.getQueryData(orderKeys.detail(scope, ids.order))).toMatchObject({
      version: 8,
      totalAmount: 45000,
    })

    await user.click(screen.getByRole('button', { name: 'Xem đơn' }))
    expect(screen.getByTestId('current-path')).toHaveTextContent(`/app/orders/${ids.order}`)

    runtime.stop()
    await settle()
  })

  it('validates blank reason in ordersApi.rejectLine before sending network call', async () => {
    const scope = seedOrderAccess()
    await expect(
      ordersApi.rejectLine(scope, ids.order, ids.line, { expectedOrderVersion: 1, reason: '   ' }),
    ).rejects.toThrow()
  })
})

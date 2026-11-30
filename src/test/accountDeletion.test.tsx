import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { HttpResponse, http } from 'msw'
import App from '../App'
import { SettingsPage } from '../features/settings/pages/SettingsPage'
import { AccountDeletionPage } from '../features/auth/pages/AccountDeletionPage'
import { useAuthStore } from '../features/auth/store/authStore'
import { setAccessToken } from '../shared/api/httpClient'
import { queryClient } from '../shared/api/queryClient'
import { formatDateTimeVi } from '../shared/utils/adminFormatting'
import type { AccountDeletionPreviewResponse, UserRole } from '../shared/types/auth'
import { base, failure } from './orderFixtures'
import { renderPage, resetTenant, seedTenant } from './managementFixtures'
import { adminUser, ownerUser, server } from './server'

const staffPreview: AccountDeletionPreviewResponse = {
  roleCode: 'WAITER',
  scope: 'USER_ONLY',
  gracePeriodDays: 30,
  scheduledPurgeAtPreview: '2026-12-30T05:00:00Z',
  willDeleteRestaurant: false,
  requiresRestaurantConfirmation: false,
  activeStaffCount: 0,
  hasActiveSubscription: true,
  subscriptionEndAt: '2027-01-15T16:59:59Z',
  pendingPurchaseCount: 0,
  openTableSessionCount: 0,
}

const ownerPreview: AccountDeletionPreviewResponse = {
  roleCode: 'OWNER',
  scope: 'RESTAURANT_AND_ALL_USERS',
  gracePeriodDays: 30,
  scheduledPurgeAtPreview: '2026-12-30T05:00:00Z',
  willDeleteRestaurant: true,
  requiresRestaurantConfirmation: true,
  activeStaffCount: 3,
  hasActiveSubscription: true,
  subscriptionEndAt: '2027-01-15T16:59:59Z',
  pendingPurchaseCount: 2,
  openTableSessionCount: 1,
}

afterEach(() => {
  cleanup()
  resetTenant()
})

describe('account deletion in settings', () => {
  it.each<UserRole>(['OWNER', 'MANAGER', 'WAITER', 'KITCHEN', 'CASHIER'])(
    'shows the self-deletion button in Settings for %s without requiring extra RBAC permissions',
    (role) => {
      seedTenant({ role, permissions: [], features: [] })
      renderPage(<SettingsPage />, { path: '/app/settings' })
      expect(screen.getByRole('button', { name: 'Xóa tài khoản' })).toBeInTheDocument()
    },
  )

  it('completes USER_ONLY deletion from /app/settings inside App (RequireAuth), sends cookie header + strict body, and shows confirmation screen', async () => {
    seedTenant({ role: 'WAITER', permissions: [], features: [] })
    let sentBody: unknown = null
    let transportHeader: string | null = null
    let authHeader: string | null = null

    server.use(
      http.get(base + '/auth/me/deletion-preview', () => HttpResponse.json(staffPreview)),
      http.post(base + '/auth/me/deletion-request', async ({ request }) => {
        sentBody = await request.json()
        transportHeader = request.headers.get('x-auth-transport')
        authHeader = request.headers.get('authorization')
        return HttpResponse.json(
          {
            requestId: '8f2b1c9d-4c12-4a2b-9e1f-123456789abc',
            scope: 'USER_ONLY',
            status: 'PENDING',
            requestedAt: '2026-11-30T05:00:00Z',
            scheduledPurgeAt: '2026-12-30T05:00:00Z',
          },
          { status: 202 },
        )
      }),
    )

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/app/settings']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Xóa tài khoản' }))
    const dialog = await screen.findByRole('dialog', { name: 'Xóa tài khoản' })

    expect(await within(dialog).findByText('Chỉ xóa tài khoản cá nhân của bạn')).toBeInTheDocument()
    expect(within(dialog).getByText('30 ngày')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Tiếp tục xóa tài khoản' }))

    // USER_ONLY should not require the restaurant confirmation checkbox.
    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'StrongPassword123!')
    await user.type(within(dialog).getByLabelText(/Lý do xóa/), '  Chuyển công việc  ')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận xóa tài khoản' }))

    expect(await screen.findByText('Đã gửi yêu cầu xóa tài khoản')).toBeInTheDocument()
    expect(screen.getByText(formatDateTimeVi('2026-12-30T05:00:00Z'))).toBeInTheDocument()
    expect(transportHeader).toBe('cookie')
    expect(authHeader).toBe('Bearer management-test')
    expect(sentBody).toEqual({
      currentPassword: 'StrongPassword123!',
      reason: 'Chuyển công việc',
    })
    await waitFor(() => expect(useAuthStore.getState().status).toBe('unauthenticated'))
  })

  it('requires restaurant confirmation checkbox for OWNER and sends confirmRestaurantDeletion=true without extra fields', async () => {
    seedTenant({ role: 'OWNER', permissions: [], features: [] })
    let sentBody: unknown = null

    server.use(
      http.get(base + '/auth/me/deletion-preview', () => HttpResponse.json(ownerPreview)),
      http.post(base + '/auth/me/deletion-request', async ({ request }) => {
        sentBody = await request.json()
        return HttpResponse.json(
          {
            requestId: 'req-owner',
            scope: 'RESTAURANT_AND_ALL_USERS',
            status: 'PENDING',
            requestedAt: '2026-11-30T05:00:00Z',
            scheduledPurgeAt: '2026-12-30T05:00:00Z',
          },
          { status: 202 },
        )
      }),
    )

    const user = userEvent.setup()
    renderPage(<SettingsPage />, { path: '/app/settings' })

    await user.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    const dialog = await screen.findByRole('dialog', { name: 'Xóa tài khoản' })

    expect(
      await within(dialog).findByText('Cảnh báo: Toàn bộ nhà hàng và mọi tài khoản nhân viên sẽ bị xóa'),
    ).toBeInTheDocument()
    expect(within(dialog).getByText(/3 tài khoản nhân viên/)).toBeInTheDocument()
    expect(within(dialog).getByText(/2 đơn sẽ bị hủy/)).toBeInTheDocument()
    expect(within(dialog).getByText(/1 phiên bàn đang mở/)).toBeInTheDocument()
    expect(within(dialog).getByText(new RegExp(formatDateTimeVi('2027-01-15T16:59:59Z')))).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Tiếp tục xóa tài khoản' }))

    const submitBtn = within(dialog).getByRole('button', { name: 'Xác nhận xóa tài khoản' })
    expect(submitBtn).toBeDisabled()

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'OwnerSecret123!')
    // Still disabled before ticking the confirmation checkbox.
    expect(submitBtn).toBeDisabled()

    await user.click(within(dialog).getByRole('checkbox'))
    expect(submitBtn).toBeEnabled()

    await user.click(submitBtn)

    await waitFor(() =>
      expect(sentBody).toEqual({
        currentPassword: 'OwnerSecret123!',
        confirmRestaurantDeletion: true,
      }),
    )
  })

  it('handles 401 INVALID_CREDENTIALS, 409 ACCOUNT_DELETION_ALREADY_PENDING, and 429 LOGIN_TEMPORARILY_LOCKED', async () => {
    seedTenant({ role: 'WAITER', permissions: [], features: [] })
    let attempt = 0
    server.use(
      http.get(base + '/auth/me/deletion-preview', () => HttpResponse.json(staffPreview)),
      http.post(base + '/auth/me/deletion-request', () => {
        attempt += 1
        if (attempt === 1) return failure('INVALID_CREDENTIALS', 401)
        if (attempt === 2) return failure('ACCOUNT_DELETION_ALREADY_PENDING', 409)
        return HttpResponse.json(
          {
            success: false,
            code: 'LOGIN_TEMPORARILY_LOCKED',
            message: 'Too many wrong passwords',
            fieldErrors: {},
            timestamp: '',
          },
          { status: 429, headers: { 'Retry-After': '900' } },
        )
      }),
    )

    const user = userEvent.setup()
    renderPage(<SettingsPage />, { path: '/app/settings' })

    await user.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
    const dialog = await screen.findByRole('dialog', { name: 'Xóa tài khoản' })
    await user.click(await within(dialog).findByRole('button', { name: 'Tiếp tục xóa tài khoản' }))

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'WrongPass!')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận xóa tài khoản' }))
    expect(await within(dialog).findByText('Mật khẩu hiện tại không đúng.')).toBeInTheDocument()
    // Session must remain authenticated after wrong password.
    expect(useAuthStore.getState().status).toBe('authenticated')

    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận xóa tài khoản' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Tài khoản hoặc nhà hàng đã có yêu cầu xóa đang chờ xử lý.',
    )

    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận xóa tài khoản' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Bạn đã nhập sai mật khẩu quá nhiều lần. Tài khoản tạm khóa trong ít phút. Vui lòng thử lại sau 15 phút.',
    )
  })
})

describe('standalone /account-deletion page', () => {
  it('allows an unauthenticated user to log in, preview, and submit account deletion', async () => {
    useAuthStore.setState({ status: 'unauthenticated', user: null, bootstrap: async () => undefined })
    let deleteHeader: string | null = null
    server.use(
      http.post(base + '/auth/login', () =>
        HttpResponse.json({
          accessToken: 'owner-access',
          refreshToken: null,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: ownerUser,
        }),
      ),
      http.get(base + '/me/entitlements', () => failure('SUBSCRIPTION_NOT_ACTIVE', 403)),
      http.get(base + '/auth/me/deletion-preview', () => HttpResponse.json(ownerPreview)),
      http.post(base + '/auth/me/deletion-request', ({ request }) => {
        deleteHeader = request.headers.get('x-auth-transport')
        return HttpResponse.json(
          {
            requestId: 'req-standalone',
            scope: 'RESTAURANT_AND_ALL_USERS',
            status: 'PENDING',
            requestedAt: '2026-11-30T05:00:00Z',
            scheduledPurgeAt: '2026-12-30T05:00:00Z',
          },
          { status: 202 },
        )
      }),
    )

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/account-deletion']}>
          <AccountDeletionPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập để tiếp tục' }))

    expect(
      await screen.findByText('Cảnh báo: Toàn bộ nhà hàng và mọi tài khoản nhân viên sẽ bị xóa'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tiếp tục xóa tài khoản' }))
    await user.click(screen.getByRole('checkbox'))
    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Xác nhận xóa tài khoản' }))

    expect(await screen.findByText('Đã gửi yêu cầu xóa tài khoản')).toBeInTheDocument()
    expect(deleteHeader).toBe('cookie')
    expect(useAuthStore.getState().status).toBe('unauthenticated')
  })

  it('recovers a pending deletion account directly on /account-deletion when login returns 403 ACCOUNT_DELETION_PENDING', async () => {
    useAuthStore.setState({ status: 'unauthenticated', user: null, bootstrap: async () => undefined })
    let loginCalls = 0
    let cancelAuthHeader: string | null = 'unset'
    server.use(
      http.post(base + '/auth/login', () => {
        loginCalls += 1
        if (loginCalls === 1) {
          return HttpResponse.json(
            {
              success: false,
              code: 'ACCOUNT_DELETION_PENDING',
              message: 'Pending deletion',
              fieldErrors: {},
              timestamp: '2026-12-02T05:00:00Z',
              details: {
                scope: 'USER_ONLY',
                scheduledPurgeAt: '2026-12-30T05:00:00Z',
              },
            },
            { status: 403 },
          )
        }
        return HttpResponse.json({
          accessToken: 'owner-restored',
          refreshToken: null,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: ownerUser,
        })
      }),
      http.post(base + '/auth/account-deletion/cancel', ({ request }) => {
        cancelAuthHeader = request.headers.get('authorization')
        return HttpResponse.json({
          requestId: 'req-2',
          scope: 'USER_ONLY',
          status: 'CANCELLED',
          cancelledAt: '2026-12-05T05:00:00Z',
        })
      }),
    )

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/account-deletion']}>
          <AccountDeletionPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập để tiếp tục' }))

    expect(await screen.findByText('Yêu cầu xóa đang chờ xử lý')).toBeInTheDocument()
    expect(screen.getByText(formatDateTimeVi('2026-12-30T05:00:00Z'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hủy xóa & Khôi phục' }))

    expect(await screen.findByText('Khôi phục tài khoản thành công')).toBeInTheDocument()
    expect(cancelAuthHeader).toBeNull()
    expect(loginCalls).toBe(2)
  })

  it('blocks SUPER_ADMIN from self-deletion on /account-deletion', () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: adminUser,
      entitlement: null,
      entitlementState: 'idle',
      bootstrap: async () => undefined,
    })
    setAccessToken('admin-token')

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/account-deletion']}>
          <AccountDeletionPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Tài khoản quản trị hệ thống không thể tự xóa.')
    expect(screen.queryByRole('button', { name: 'Tiếp tục xóa tài khoản' })).not.toBeInTheDocument()
  })
})

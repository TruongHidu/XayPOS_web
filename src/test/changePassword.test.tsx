import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { HttpResponse, http } from 'msw'
import App from '../App'
import { SettingsPage } from '../features/settings/pages/SettingsPage'
import { useAuthStore } from '../features/auth/store/authStore'
import { getAccessToken, setAccessToken } from '../shared/api/httpClient'
import { queryClient } from '../shared/api/queryClient'
import type { UserRole } from '../shared/types/auth'
import { base, failure } from './orderFixtures'
import { renderPage, resetTenant, seedTenant } from './managementFixtures'
import { adminUser, ownerUser, seedBrowserSession, server } from './server'

afterEach(() => {
  cleanup()
  resetTenant()
})

describe('change password', () => {
  it.each<UserRole>(['OWNER', 'MANAGER', 'WAITER', 'KITCHEN', 'CASHIER'])(
    'shows the change password button in Settings for %s without requiring RBAC permissions',
    (role) => {
      seedTenant({ role, permissions: [], features: [] })
      renderPage(<SettingsPage />, { path: '/app/settings' })
      expect(screen.getByRole('button', { name: 'Đổi mật khẩu' })).toBeInTheDocument()
    },
  )

  it('validates empty fields, min length, unchanged password, and mismatch on client without calling API', async () => {
    seedTenant({ role: 'WAITER', permissions: [], features: [] })
    let apiCalls = 0
    server.use(
      http.post(base + '/auth/me/change-password', () => {
        apiCalls += 1
        return new HttpResponse(null, { status: 204 })
      }),
    )

    const user = userEvent.setup()
    renderPage(<SettingsPage />, { path: '/app/settings' })

    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' })

    // 1. Empty submit
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu hiện tại là bắt buộc.')).toBeInTheDocument()
    expect(within(dialog).getByText('Mật khẩu mới cần ít nhất 8 ký tự.')).toBeInTheDocument()
    expect(within(dialog).getByText('Vui lòng nhập lại mật khẩu mới.')).toBeInTheDocument()

    // 2. Too short new password
    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'OldPassword123!')
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'short')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'short')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu mới cần ít nhất 8 ký tự.')).toBeInTheDocument()

    // 3. New password equals current password
    await user.clear(within(dialog).getByLabelText('Mật khẩu mới'))
    await user.clear(within(dialog).getByLabelText('Nhập lại mật khẩu mới'))
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'OldPassword123!')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'OldPassword123!')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu mới phải khác mật khẩu hiện tại.')).toBeInTheDocument()

    // 4. Confirmation mismatch
    await user.clear(within(dialog).getByLabelText('Mật khẩu mới'))
    await user.clear(within(dialog).getByLabelText('Nhập lại mật khẩu mới'))
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'NewStrongPassword456!')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'DifferentPassword789!')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu xác nhận không khớp.')).toBeInTheDocument()

    expect(apiCalls).toBe(0)
  })

  it('changes password from SettingsPage, sends cookie header + strict 3-field payload, clears session, and shows notice on /login', async () => {
    seedTenant({ role: 'OWNER', permissions: [], features: [] })
    let sentBody: unknown = null
    let transportHeader: string | null = null
    let authHeader: string | null = null

    server.use(
      http.post(base + '/auth/me/change-password', async ({ request }) => {
        sentBody = await request.json()
        transportHeader = request.headers.get('x-auth-transport')
        authHeader = request.headers.get('authorization')
        return new HttpResponse(null, { status: 204 })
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

    await user.click(await screen.findByRole('button', { name: 'Đổi mật khẩu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' })

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'OldPassword123!')
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'NewStrongPassword456!')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'NewStrongPassword456!')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))

    expect(
      await screen.findByText('Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.'),
    ).toBeInTheDocument()
    expect(transportHeader).toBe('cookie')
    expect(authHeader).toBe('Bearer management-test')
    expect(sentBody).toEqual({
      currentPassword: 'OldPassword123!',
      newPassword: 'NewStrongPassword456!',
      confirmNewPassword: 'NewStrongPassword456!',
    })
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(getAccessToken()).toBeNull()
  })

  it('allows SUPER_ADMIN to change password from AdminShell and redirects to /login with notice', async () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: adminUser,
      entitlement: null,
      entitlementState: 'idle',
      bootstrap: async () => undefined,
    })
    setAccessToken('admin-token')

    let called = false
    server.use(
      http.post(base + '/auth/me/change-password', () => {
        called = true
        return new HttpResponse(null, { status: 204 })
      }),
    )

    const user = userEvent.setup()
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await user.click(await screen.findByRole('button', { name: 'Đổi mật khẩu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' })

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'AdminOld123!')
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'AdminNew456!')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'AdminNew456!')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))

    expect(
      await screen.findByText('Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.'),
    ).toBeInTheDocument()
    expect(called).toBe(true)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
  })

  it('maps backend 401 INVALID_CREDENTIALS (without refresh/logout), 400 errors, and 429 rate-limit errors', async () => {
    seedTenant({ role: 'WAITER', permissions: [], features: [] })
    let refreshCalls = 0
    let attempt = 0
    server.use(
      http.post(base + '/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({}, { status: 500 })
      }),
      http.post(base + '/auth/me/change-password', () => {
        attempt += 1
        if (attempt === 1) return failure('INVALID_CREDENTIALS', 401)
        if (attempt === 2) return failure('PASSWORD_UNCHANGED', 400)
        if (attempt === 3) return failure('PASSWORD_CONFIRMATION_MISMATCH', 400)
        if (attempt === 4) {
          return HttpResponse.json(
            {
              success: false,
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              fieldErrors: { newPassword: 'Mật khẩu quá yếu.' },
              timestamp: '',
            },
            { status: 400 },
          )
        }
        if (attempt === 5) {
          return HttpResponse.json(
            { success: false, code: 'LOGIN_TEMPORARILY_LOCKED', message: 'Locked', fieldErrors: {}, timestamp: '' },
            { status: 429, headers: { 'Retry-After': '900' } },
          )
        }
        return HttpResponse.json(
          { success: false, code: 'TOO_MANY_REQUESTS', message: 'Rate limited', fieldErrors: {}, timestamp: '' },
          { status: 429, headers: { 'Retry-After': '45' } },
        )
      }),
    )

    const user = userEvent.setup()
    renderPage(<SettingsPage />, { path: '/app/settings' })
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' })

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'OldPassword123!')
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'NewStrongPassword456!')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'NewStrongPassword456!')

    // 1. 401 INVALID_CREDENTIALS keeps session & does not refresh
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu hiện tại không đúng.')).toBeInTheDocument()
    expect(refreshCalls).toBe(0)
    expect(useAuthStore.getState().status).toBe('authenticated')

    // 2. 400 PASSWORD_UNCHANGED
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu mới phải khác mật khẩu hiện tại.')).toBeInTheDocument()

    // 3. 400 PASSWORD_CONFIRMATION_MISMATCH
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu xác nhận không khớp.')).toBeInTheDocument()

    // 4. 400 VALIDATION_ERROR fieldErrors
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByText('Mật khẩu quá yếu.')).toBeInTheDocument()

    // 5. 429 LOGIN_TEMPORARILY_LOCKED with Retry-After
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Bạn đã nhập sai mật khẩu quá nhiều lần. Tài khoản tạm khóa trong ít phút. Vui lòng thử lại sau 15 phút.',
    )

    // 6. 429 TOO_MANY_REQUESTS with Retry-After
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Bạn thao tác quá nhanh, vui lòng thử lại sau. Vui lòng thử lại sau 45 giây.',
    )
  })

  it('refreshes expired access token (401 UNAUTHORIZED) and retries change-password successfully', async () => {
    seedTenant({ role: 'OWNER', permissions: [], features: [] })
    seedBrowserSession('refresh-valid')
    setAccessToken('expired-token')

    let refreshCalls = 0
    let changeCalls = 0
    server.use(
      http.post(base + '/auth/refresh', () => {
        refreshCalls += 1
        return HttpResponse.json({
          accessToken: 'fresh-token',
          refreshToken: null,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: ownerUser,
        })
      }),
      http.post(base + '/auth/me/change-password', ({ request }) => {
        changeCalls += 1
        if (request.headers.get('authorization') === 'Bearer fresh-token') {
          return new HttpResponse(null, { status: 204 })
        }
        return failure('UNAUTHORIZED', 401)
      }),
    )

    const user = userEvent.setup()
    renderPage(<SettingsPage />, { path: '/app/settings' })
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' })

    await user.type(within(dialog).getByLabelText('Mật khẩu hiện tại'), 'OldPassword123!')
    await user.type(within(dialog).getByLabelText('Mật khẩu mới'), 'NewStrongPassword456!')
    await user.type(within(dialog).getByLabelText('Nhập lại mật khẩu mới'), 'NewStrongPassword456!')
    await user.click(within(dialog).getByRole('button', { name: 'Đổi mật khẩu' }))

    await waitFor(() => expect(changeCalls).toBe(2))
    expect(refreshCalls).toBe(1)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().authNotice).toBe(
      'Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.',
    )
  })
})

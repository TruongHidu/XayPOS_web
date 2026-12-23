import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { useAuthStore } from '../features/auth/store/authStore'
import { ownerUser, server } from './server'

describe('login page', () => {
  beforeEach(() => useAuthStore.getState().clearSession())
  it('shows field validation and does not call API for empty fields', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><LoginPage /></MemoryRouter>)
    const playLinks = screen.getAllByRole('link', { name: /Google Play/i })
    expect(playLinks.length).toBeGreaterThanOrEqual(1)
    expect(playLinks[0]).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=nvt.xaypos.app')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByText('Email là bắt buộc.')).toBeInTheDocument()
    expect(screen.getByText('Mật khẩu là bắt buộc.')).toBeInTheDocument()
  })
  it('shows the backend invalid credentials message', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><LoginPage /></MemoryRouter>)
    await user.type(screen.getByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.')
  })
  it('authenticates an admin and chooses the admin default route', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><LoginPage /></MemoryRouter>)
    await user.type(screen.getByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'correct')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(useAuthStore.getState().user?.role).toBe('SUPER_ADMIN')
  })
  it('ignores a stale tenant returnUrl when an admin logs in', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/login?returnUrl=%2Fapp%2Forders']}><Routes><Route path="/login" element={<LoginPage />} /><Route path="/admin/dashboard" element={<div>ADMIN DASHBOARD</div>} /><Route path="/app/orders" element={<div>TENANT DASHBOARD</div>} /></Routes></MemoryRouter>)
    await user.type(screen.getByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'correct')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByText('ADMIN DASHBOARD')).toBeInTheDocument()
    expect(screen.queryByText('TENANT DASHBOARD')).not.toBeInTheDocument()
  })

  it('opens recovery dialog on 403 ACCOUNT_DELETION_PENDING, cancels deletion, and logs in automatically', async () => {
    let loginAttempt = 0
    let cancelPayload: unknown = null
    let cancelAuthHeader: string | null = 'unset'
    server.use(
      http.post('http://localhost:8080/api/v1/auth/login', () => {
        loginAttempt += 1
        if (loginAttempt === 1) {
          return HttpResponse.json(
            {
              success: false,
              code: 'ACCOUNT_DELETION_PENDING',
              message: 'Account is scheduled for permanent deletion.',
              fieldErrors: {},
              timestamp: '2026-12-02T05:00:00Z',
              details: {
                scope: 'RESTAURANT_AND_ALL_USERS',
                scheduledPurgeAt: '2026-12-30T05:00:00Z',
              },
            },
            { status: 403 },
          )
        }
        return HttpResponse.json({
          accessToken: 'restored-access',
          refreshToken: null,
          tokenType: 'Bearer',
          expiresIn: 900,
          user: ownerUser,
        })
      }),
      http.post('http://localhost:8080/api/v1/auth/account-deletion/cancel', async ({ request }) => {
        cancelAuthHeader = request.headers.get('authorization')
        cancelPayload = await request.json()
        return HttpResponse.json({
          requestId: 'req-1',
          scope: 'RESTAURANT_AND_ALL_USERS',
          status: 'CANCELLED',
          cancelledAt: '2026-12-05T05:00:00Z',
        })
      }),
    )

    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/app/home" element={<div>TENANT HOME</div>} />
        </Routes>
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Email'), 'Owner@Example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    const dialog = await screen.findByRole('dialog', { name: 'Tài khoản đang chờ xóa vĩnh viễn' })
    expect(within(dialog).getByText(/toàn bộ nhà hàng của bạn đang chờ xóa vĩnh viễn/i)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Hủy xóa & Khôi phục' }))

    expect(await screen.findByText('TENANT HOME')).toBeInTheDocument()
    expect(cancelAuthHeader).toBeNull()
    expect(cancelPayload).toEqual({
      email: 'owner@example.com',
      password: 'StrongPassword123!',
    })
    expect(loginAttempt).toBe(2)
  })

  it.each([
    {
      code: 'ACCOUNT_DELETION_GRACE_EXPIRED',
      status: 409,
      expected: 'Đã quá thời hạn 30 ngày ân hạn, không thể khôi phục tài khoản này.',
    },
    {
      code: 'RESTAURANT_UNAVAILABLE',
      status: 409,
      expected: 'Nhà hàng không còn hoạt động hoặc đã bị xóa nên không thể khôi phục tài khoản.',
    },
    {
      code: 'STAFF_LIMIT_EXCEEDED',
      status: 409,
      expected: 'Nhà hàng đã đạt giới hạn số nhân viên tối đa của gói hiện tại nên chưa thể khôi phục tài khoản. Vui lòng liên hệ chủ quán.',
    },
    {
      code: 'TOO_MANY_REQUESTS',
      status: 429,
      retryAfter: '45',
      expected: 'Bạn thao tác quá nhanh, vui lòng thử lại sau. Vui lòng thử lại sau 45 giây.',
    },
  ])('shows Vietnamese error inside recovery dialog when cancel fails with $code', async ({ code, status, retryAfter, expected }) => {
    server.use(
      http.post('http://localhost:8080/api/v1/auth/login', () =>
        HttpResponse.json(
          {
            success: false,
            code: 'ACCOUNT_DELETION_PENDING',
            message: 'Pending',
            fieldErrors: {},
            timestamp: '2026-12-02T05:00:00Z',
            details: { scope: 'USER_ONLY', scheduledPurgeAt: '2026-12-30T05:00:00Z' },
          },
          { status: 403 },
        ),
      ),
      http.post('http://localhost:8080/api/v1/auth/account-deletion/cancel', () =>
        HttpResponse.json(
          { success: false, code, message: 'Server error', fieldErrors: {}, timestamp: '' },
          { status, headers: retryAfter ? { 'Retry-After': retryAfter } : undefined },
        ),
      ),
    )

    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    )

    await user.type(screen.getByLabelText('Email'), 'staff@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'StrongPassword123!')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    const dialog = await screen.findByRole('dialog', { name: 'Tài khoản đang chờ xóa vĩnh viễn' })
    await user.click(within(dialog).getByRole('button', { name: 'Hủy xóa & Khôi phục' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(expected)
  })
})

import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { HttpResponse, http } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { useAuthStore } from '../features/auth/store/authStore'
import { queryClient } from '../shared/api/queryClient'
import type { RegistrationPendingResponse } from '../shared/types/auth'
import { API, apiError, catalog, onboardingOwner, onboardingStatus, restaurantProfile } from './onboardingFixtures'
import { server } from './server'

const renderApp = (entry: string) =>
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[entry]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

const onboardingHandlers = [
  http.get(`${API}/packages`, () => HttpResponse.json(catalog)),
  http.get(`${API}/subscriptions/onboarding`, () => HttpResponse.json(onboardingStatus())),
  http.get(`${API}/restaurants/me`, () => HttpResponse.json(restaurantProfile())),
  http.get(`${API}/subscription-purchases`, () => HttpResponse.json({ content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 })),
]
const notActive = http.get(`${API}/me/entitlements`, () => apiError(403, 'SUBSCRIPTION_NOT_ACTIVE'))
const authResponse = { accessToken: 'a', refreshToken: null, tokenType: 'Bearer', expiresIn: 900, user: onboardingOwner }
const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString()
const pending = (resendInSeconds: number): RegistrationPendingResponse => ({
  registrationId: 'reg-1',
  codeExpiresAt: inSeconds(600),
  resendAvailableAt: inSeconds(resendInSeconds),
})
const startsVerification = (resendInSeconds = 60) =>
  http.post(`${API}/auth/register-restaurant`, () => HttpResponse.json(pending(resendInSeconds), { status: 202 }))

const fillAndSubmit = async (user: ReturnType<typeof userEvent.setup>) => {
  await screen.findByRole('button', { name: 'Tạo tài khoản' })
  await user.type(screen.getByLabelText('Tên nhà hàng'), 'Quán Đồng Quê')
  await user.type(screen.getByLabelText('Họ tên'), 'Chủ Quán')
  await user.type(screen.getByLabelText('Email'), 'Owner@Example.com')
  await user.type(screen.getByLabelText('Mật khẩu'), 'matkhau123')
  await user.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  await screen.findByRole('heading', { name: 'Xác minh email' })
}

describe('register page with e-mail verification', () => {
  beforeEach(() => {
    sessionStorage.clear()
    useAuthStore.getState().clearSession()
  })

  it('asks for the mailed code instead of logging in, then lands on onboarding', async () => {
    let sentCode: unknown
    server.use(
      ...onboardingHandlers,
      notActive,
      startsVerification(),
      http.post(`${API}/auth/registrations/reg-1/verify`, async ({ request }) => {
        sentCode = ((await request.json()) as { code: string }).code
        return HttpResponse.json(authResponse, { status: 201 })
      }),
    )
    const user = userEvent.setup()
    renderApp('/register?package=PRO')
    await fillAndSubmit(user)

    expect(screen.getByText('owner@example.com')).toBeInTheDocument()
    expect(useAuthStore.getState().user).toBeNull()
    const confirm = screen.getByRole('button', { name: 'Xác nhận' })
    expect(confirm).toBeDisabled()

    await user.type(screen.getByLabelText('Mã xác minh'), '12a3456')
    expect(screen.getByLabelText('Mã xác minh')).toHaveValue('123456')
    await user.click(confirm)

    expect(await screen.findByRole('heading', { name: 'Thông tin nhà hàng' })).toBeInTheDocument()
    expect(sentCode).toBe('123456')
  })

  it('says when the code is wrong and clears it for another try', async () => {
    server.use(
      startsVerification(),
      http.post(`${API}/auth/registrations/reg-1/verify`, () => apiError(400, 'REGISTRATION_CODE_INVALID')),
    )
    const user = userEvent.setup()
    renderApp('/register')
    await fillAndSubmit(user)

    await user.type(screen.getByLabelText('Mã xác minh'), '000000')
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }))

    expect(await screen.findByText('Mã xác minh không đúng.')).toBeInTheDocument()
    expect(screen.getByLabelText('Mã xác minh')).toHaveValue('')
  })

  it('keeps resend disabled during the cooldown, then sends a new code', async () => {
    let resends = 0
    server.use(
      startsVerification(0),
      http.post(`${API}/auth/registrations/reg-1/resend`, () => {
        resends += 1
        return HttpResponse.json(pending(60), { status: 202 })
      }),
    )
    const user = userEvent.setup()
    renderApp('/register')
    await fillAndSubmit(user)

    await user.click(screen.getByRole('button', { name: 'Gửi lại mã' }))

    expect(await screen.findByText(/Đã gửi mã mới/)).toBeInTheDocument()
    expect(resends).toBe(1)
    expect(screen.getByRole('button', { name: /Gửi lại sau \d+ giây/ })).toBeDisabled()
  })

  it('offers to register again when the sign-up has expired, keeping the form filled', async () => {
    server.use(
      startsVerification(),
      http.post(`${API}/auth/registrations/reg-1/verify`, () => apiError(404, 'REGISTRATION_NOT_FOUND')),
    )
    const user = userEvent.setup()
    renderApp('/register')
    await fillAndSubmit(user)

    await user.type(screen.getByLabelText('Mã xác minh'), '123456')
    await user.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(await screen.findByText('Lượt đăng ký đã hết hạn. Vui lòng đăng ký lại.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Đăng ký lại' }))

    await waitFor(() => expect(screen.getByLabelText('Tên nhà hàng')).toHaveValue('Quán Đồng Quê'))
    expect(screen.getByLabelText('Email')).toHaveValue('Owner@Example.com')
  })
})

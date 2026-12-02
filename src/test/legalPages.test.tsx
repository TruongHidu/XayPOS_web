import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { HttpResponse, http } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { useAuthStore } from '../features/auth/store/authStore'
import { queryClient } from '../shared/api/queryClient'
import { API, catalog } from './onboardingFixtures'
import { server } from './server'

const renderApp = (entry: string) =>
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[entry]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('legal pages (Google Play compliance)', () => {
  beforeEach(() => {
    sessionStorage.clear()
    useAuthStore.getState().clearSession()
  })

  it('renders /privacy-policy immediately for unauthenticated visitors without auth redirect or loading screen', () => {
    renderApp('/privacy-policy')

    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách quyền riêng tư' })).toBeInTheDocument()
    expect(document.title).toContain('Chính sách quyền riêng tư')
    expect(screen.queryByRole('heading', { name: 'Đăng nhập' })).not.toBeInTheDocument()

    // Required Google Play disclosures
    expect(screen.getAllByText(/Xây POS/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/0338730089/)).toBeInTheDocument()
    expect(screen.getByText(/CAMERA/)).toBeInTheDocument()
    expect(screen.getAllByText(/Thư viện ảnh/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/dòng máy\/model/i)).toBeInTheDocument()
    expect(screen.getAllByText(/VietQR/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/30 ngày/).length).toBeGreaterThan(0)
    expect(screen.getByText(/dạng đã ẩn danh/i)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /account-deletion/i })[0]).toHaveAttribute(
      'href',
      '/account-deletion?lang=vi',
    )
  })

  it('supports bilingual VI <-> EN switching and ?lang=en on /privacy-policy', async () => {
    const user = userEvent.setup()
    renderApp('/privacy-policy?lang=en')

    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument()
    expect(document.title).toContain('Privacy Policy')
    expect(screen.getByText(/30-day grace period/i)).toBeInTheDocument()
    expect(screen.getByText(/CAMERA/)).toBeInTheDocument()
    expect(screen.getByText(/0338730089/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tiếng Việt' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách quyền riêng tư' })).toBeInTheDocument()
    expect(document.title).toContain('Chính sách quyền riêng tư')

    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeInTheDocument()
  })

  it('renders /terms immediately for unauthenticated visitors and switches between VI and EN', async () => {
    const user = userEvent.setup()
    renderApp('/terms')

    expect(screen.getByRole('heading', { level: 1, name: 'Điều khoản sử dụng' })).toBeInTheDocument()
    expect(document.title).toContain('Điều khoản sử dụng')
    expect(screen.queryByRole('heading', { name: 'Đăng nhập' })).not.toBeInTheDocument()
    expect(screen.getByText(/15 phút/)).toBeInTheDocument()
    expect(screen.getByText(/không phải là đơn vị trung gian thanh toán/i)).toBeInTheDocument()
    expect(screen.getByText(/0338730089/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /account-deletion/i })).toHaveAttribute('href', '/account-deletion?lang=vi')

    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of Use' })).toBeInTheDocument()
    expect(document.title).toContain('Terms of Use')
    expect(screen.getByText(/15 minutes/i)).toBeInTheDocument()
    expect(screen.getByText(/not a payment gateway/i)).toBeInTheDocument()
  })

  it('links to /privacy-policy, /terms, and /account-deletion from the landing page footer', async () => {
    server.use(http.get(`${API}/packages`, () => HttpResponse.json(catalog)))
    renderApp('/')

    expect(screen.getByRole('link', { name: 'Chính sách bảo mật' })).toHaveAttribute('href', '/privacy-policy')
    expect(screen.getByRole('link', { name: 'Điều khoản sử dụng' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: 'Xóa tài khoản' })).toHaveAttribute('href', '/account-deletion')
  })

  it('displays bilingual policy note and legal cross-links on /account-deletion', async () => {
    const user = userEvent.setup()
    renderApp('/account-deletion?lang=en')

    expect(await screen.findByText(/Account & Data Deletion Policy/i)).toBeInTheDocument()
    expect(screen.getByText(/30-day grace period/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy-policy?lang=en')
    expect(screen.getByRole('link', { name: 'Terms of Use' })).toHaveAttribute('href', '/terms?lang=en')

    await user.click(screen.getByRole('button', { name: 'VI' }))
    expect(screen.getByText(/Chính sách xóa tài khoản & dữ liệu/i)).toBeInTheDocument()
  })
})

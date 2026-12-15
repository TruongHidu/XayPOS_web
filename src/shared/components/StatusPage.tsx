import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../features/auth/store/authStore'
import { defaultRouteForUser } from '../utils/routing'

type StatusKind = 'loading' | 'forbidden' | 'subscription' | 'unavailable' | 'not-found' | 'network'
const icon: Record<StatusKind, string> = { loading: '…', forbidden: '403', subscription: '!', unavailable: '!', 'not-found': '404', network: '×' }

export function StatusPage({ kind, title, description }: { kind: StatusKind; title: string; description?: string }) {
  const user = useAuthStore((state) => state.user)
  const signOut = useAuthStore((state) => state.signOut)
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const showDeletionLink = kind === 'subscription' || kind === 'unavailable'
  const resolvedHome = user ? defaultRouteForUser(user) : '/'
  const homeTarget = resolvedHome === '/forbidden' ? '/' : resolvedHome

  const handleSignOut = async () => {
    setSigningOut(true)
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <main className="status-page">
      <section className="card status-card">
        <div className="status-icon" aria-hidden="true">{icon[kind]}</div>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
        {kind !== 'loading' && (
          <p style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            <Link className="button button-primary" to={homeTarget}>Về trang chính</Link>
            {user && (
              <button type="button" className="button button-ghost" disabled={signingOut} onClick={() => void handleSignOut()}>
                {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
              </button>
            )}
            {showDeletionLink && <Link className="button button-ghost" to="/account-deletion">Xóa tài khoản</Link>}
          </p>
        )}
      </section>
    </main>
  )
}

import { Link } from 'react-router-dom'

type StatusKind = 'loading' | 'forbidden' | 'subscription' | 'unavailable' | 'not-found' | 'network'
const icon: Record<StatusKind, string> = { loading: '…', forbidden: '403', subscription: '!', unavailable: '!', 'not-found': '404', network: '×' }

export function StatusPage({ kind, title, description }: { kind: StatusKind; title: string; description?: string }) {
  const showDeletionLink = kind === 'subscription' || kind === 'unavailable'
  return (
    <main className="status-page">
      <section className="card status-card">
        <div className="status-icon" aria-hidden="true">{icon[kind]}</div>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
        {kind !== 'loading' && (
          <p style={{ marginTop: 24, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            <Link className="button button-primary" to="/app">Về trang chính</Link>
            {showDeletionLink && <Link className="button button-ghost" to="/account-deletion">Xóa tài khoản</Link>}
          </p>
        )}
      </section>
    </main>
  )
}

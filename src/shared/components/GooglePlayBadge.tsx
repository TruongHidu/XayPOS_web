import { QRCodeSVG } from 'qrcode.react'
import { env } from '../config/env'
import './googlePlay.css'

/** Official 4-color Google Play triangle glyph. */
export function GooglePlayIcon({ className = 'gplay-badge-icon' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#00D2FF"
        d="M3.61 1.81A1.6 1.6 0 0 0 3 3.09v17.82a1.6 1.6 0 0 0 .61 1.28l.08.07 9.98-9.98v-.56L3.69 1.74z"
      />
      <path fill="#00F076" d="M17.01 15.61 13.67 12.28v-.56l3.34-3.33.08.04 3.96 2.25c1.13.64 1.13 1.7 0 2.34l-3.96 2.25z" />
      <path fill="#FF3A44" d="m17.09 15.57-3.42-3.42-10.06 10.06c.37.39.99.44 1.69.04l11.79-6.68" />
      <path fill="#FFC900" d="M17.09 8.43 5.3 1.75c-.7-.4-1.32-.35-1.69.04l10.06 10.06z" />
    </svg>
  )
}

interface GooglePlayBadgeProps {
  variant?: 'dark' | 'light'
  size?: 'sm' | 'md'
  className?: string
}

export function GooglePlayBadge({ variant = 'dark', size = 'md', className }: GooglePlayBadgeProps) {
  const classes = [
    'gplay-badge',
    variant === 'light' ? 'gplay-badge-light' : 'gplay-badge-dark',
    size === 'sm' ? 'gplay-badge-sm' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <a
      className={classes}
      href={env.googlePlayUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Tải ứng dụng ${env.appName} trên Google Play (CH Play)`}
    >
      <GooglePlayIcon />
      <span className="gplay-badge-copy">
        <span className="gplay-badge-eyebrow">Tải ngay trên</span>
        <span className="gplay-badge-store">Google Play</span>
      </span>
    </a>
  )
}

interface GooglePlayQrCardProps {
  size?: number
  caption?: string
  className?: string
}

export function GooglePlayQrCard({
  size = 152,
  caption = 'Quét mã QR bằng điện thoại để tải trên CH Play',
  className,
}: GooglePlayQrCardProps) {
  return (
    <figure className={['gplay-qr-card', className].filter(Boolean).join(' ')}>
      <div className="gplay-qr-frame">
        <QRCodeSVG
          value={env.googlePlayUrl}
          size={size}
          level="M"
          marginSize={1}
          title={`Mã QR tải ứng dụng ${env.appName} trên Google Play`}
          role="img"
          aria-label={`Mã QR tải ứng dụng ${env.appName} trên Google Play`}
        />
      </div>
      <figcaption className="gplay-qr-caption">{caption}</figcaption>
    </figure>
  )
}

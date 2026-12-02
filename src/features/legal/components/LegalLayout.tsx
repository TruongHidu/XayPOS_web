import { useEffect, type PropsWithChildren } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BrandMark } from '../../../shared/components/BrandMark'
import { LEGAL_CONFIG, type LegalLang } from '../legalConfig'
import '../../../shared/styles/brand.css'
import '../legal.css'

export interface LegalTocItem {
  id: string
  label: string
}

interface LegalLayoutProps {
  badge: string
  title: string
  documentTitle: string
  summary: string
  toc: LegalTocItem[]
  lang: LegalLang
  onLangChange: (lang: LegalLang) => void
}

export function LegalLayout({
  badge,
  title,
  documentTitle,
  summary,
  toc,
  lang,
  onLangChange,
  children,
}: PropsWithChildren<LegalLayoutProps>) {
  const { pathname } = useLocation()
  const langQuery = `?lang=${lang}`

  useEffect(() => {
    document.title = documentTitle
  }, [documentTitle])

  const labels =
    lang === 'en'
      ? {
          navAria: 'Legal documents navigation',
          privacy: 'Privacy Policy',
          terms: 'Terms of Use',
          deletion: 'Account Deletion',
          home: 'Home',
          tocTitle: 'On this page',
          effectiveLabel: 'Effective date:',
          effectiveDate: LEGAL_CONFIG.effectiveDateEn,
          appLabel: 'Application:',
          publisherLabel: 'Publisher:',
          publisher: LEGAL_CONFIG.publisherName,
          langGroup: 'Language switcher',
        }
      : {
          navAria: 'Điều hướng trang pháp lý',
          privacy: 'Chính sách bảo mật',
          terms: 'Điều khoản sử dụng',
          deletion: 'Xóa tài khoản',
          home: 'Trang chủ',
          tocTitle: 'Mục lục nhanh',
          effectiveLabel: 'Ngày hiệu lực:',
          effectiveDate: LEGAL_CONFIG.effectiveDateVi,
          appLabel: 'Ứng dụng:',
          publisherLabel: 'Đơn vị phát hành:',
          publisher: LEGAL_CONFIG.publisherNameVi,
          langGroup: 'Chọn ngôn ngữ',
        }

  return (
    <div className="brand-scope legal-page" lang={lang}>
      <header className="legal-header">
        <div className="legal-container legal-header-inner">
          <Link className="brand-logo" to="/">
            <BrandMark className="brand-logo-mark" />
            {LEGAL_CONFIG.appName}
          </Link>

          <nav className="legal-header-nav" aria-label={labels.navAria}>
            <Link
              to={`/privacy-policy${langQuery}`}
              aria-current={pathname === '/privacy-policy' ? 'page' : undefined}
            >
              {labels.privacy}
            </Link>
            <Link to={`/terms${langQuery}`} aria-current={pathname === '/terms' ? 'page' : undefined}>
              {labels.terms}
            </Link>
            <Link to={`/account-deletion${langQuery}`}>{labels.deletion}</Link>
          </nav>

          <div className="legal-header-actions">
            <div className="legal-lang-switch" role="group" aria-label={labels.langGroup}>
              <button
                type="button"
                className="legal-lang-button"
                aria-pressed={lang === 'vi'}
                onClick={() => onLangChange('vi')}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                className="legal-lang-button"
                aria-pressed={lang === 'en'}
                onClick={() => onLangChange('en')}
              >
                English
              </button>
            </div>
          </div>
        </div>
      </header>

      <section className="legal-hero">
        <div className="legal-container">
          <span className="legal-badge">{badge}</span>
          <h1>{title}</h1>
          <p className="legal-hero-summary">{summary}</p>
          <ul className="legal-meta">
            <li>
              <strong>{labels.appLabel}</strong> {LEGAL_CONFIG.appName}
            </li>
            <li>
              <strong>{labels.publisherLabel}</strong> {labels.publisher}
            </li>
            <li>
              <strong>{labels.effectiveLabel}</strong> {labels.effectiveDate}
            </li>
          </ul>
        </div>
      </section>

      <main className="legal-body">
        <div className="legal-container legal-grid">
          <aside className="legal-toc" aria-label={labels.tocTitle}>
            <p className="legal-toc-title">{labels.tocTitle}</p>
            <ol>
              {toc.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.label}</a>
                </li>
              ))}
            </ol>
          </aside>

          <article className="legal-article">{children}</article>
        </div>
      </main>

      <footer className="legal-footer">
        <div className="legal-container legal-footer-inner">
          <span>
            © {new Date().getFullYear()} {LEGAL_CONFIG.appName}
          </span>
          <nav className="legal-footer-links" aria-label={labels.navAria}>
            <Link to="/">{labels.home}</Link>
            <Link to={`/privacy-policy${langQuery}`}>{labels.privacy}</Link>
            <Link to={`/terms${langQuery}`}>{labels.terms}</Link>
            <Link to={`/account-deletion${langQuery}`}>{labels.deletion}</Link>
            <a href={`tel:${LEGAL_CONFIG.phone}`}>{LEGAL_CONFIG.phoneDisplay}</a>
          </nav>
        </div>
      </footer>
    </div>
  )
}

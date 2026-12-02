export type LegalLang = 'vi' | 'en'

/**
 * Centralized identity & contact metadata for Xây POS legal pages
 * (Privacy Policy, Terms of Use, Account Deletion).
 *
 * Update `publisherName` and `supportEmail` here so they match your
 * Google Play Console developer account before publishing.
 */
export const LEGAL_CONFIG = {
  appName: 'Xây POS',
  domain: 'https://xaypos.hiducourse.click',
  /** Must match the developer/organization name shown on Google Play Console. */
  publisherName: 'Xây POS Team',
  publisherNameVi: 'Đơn vị phát hành Xây POS',
  /** Official support & privacy contact email. */
  supportEmail: 'support@hiducourse.click',
  phone: '0338730089',
  phoneDisplay: '0338 730 089',
  facebookUrl: 'https://www.facebook.com/vantruongvjppro/',
  effectiveDateVi: '02/12/2026',
  effectiveDateEn: 'December 2, 2026',
  gracePeriodDays: 30,
  priceLockMinutes: 15,
} as const

export function parseLegalLang(value: string | null): LegalLang {
  return value?.toLowerCase() === 'en' ? 'en' : 'vi'
}

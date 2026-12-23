const readBoolean = (value: string | undefined) => value?.toLowerCase() === 'true'

const DEFAULT_GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=nvt.xaypos.app'

export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1',
  appName: import.meta.env.VITE_APP_NAME ?? 'Xây POS',
  enableQrApi: readBoolean(import.meta.env.VITE_ENABLE_QR_API),
  realtimeEnabled: readBoolean(import.meta.env.VITE_REALTIME_ENABLED),
  realtimeUrl: import.meta.env.VITE_REALTIME_URL || undefined,
  /** Cloudflare Turnstile site key (public). Empty: registration renders no CAPTCHA and sends no token. */
  turnstileSiteKey: (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) || undefined,
  /** Official Google Play (CH Play) store listing URL for the Xây POS Android app. */
  googlePlayUrl: (import.meta.env.VITE_GOOGLE_PLAY_URL as string | undefined) || DEFAULT_GOOGLE_PLAY_URL,
}

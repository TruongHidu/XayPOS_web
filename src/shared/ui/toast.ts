import { create } from 'zustand'
import { normalizeApiError } from '../errors/normalizeApiError'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastOptions {
  durationMs?: number
  action?: ToastAction
  prominent?: boolean
}

export interface ToastItem {
  id: number
  tone: ToastTone
  message: string
  action?: ToastAction
  prominent?: boolean
}

interface ToastState {
  items: ToastItem[]
  push: (tone: ToastTone, message: string, durationOrOptions?: number | ToastOptions) => number
  dismiss: (id: number) => void
  clear: () => void
}

let nextId = 1
const MAX_VISIBLE = 4

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push: (tone, message, durationOrOptions) => {
    const options: ToastOptions =
      typeof durationOrOptions === 'number' ? { durationMs: durationOrOptions } : (durationOrOptions ?? {})
    const durationMs = options.durationMs ?? (options.prominent ? 15_000 : tone === 'error' ? 7000 : 4000)
    const id = nextId++
    set((state) => ({
      items: [
        ...state.items,
        { id, tone, message, action: options.action, prominent: options.prominent },
      ].slice(-MAX_VISIBLE),
    }))
    if (durationMs > 0) setTimeout(() => get().dismiss(id), durationMs)
    return id
  },
  dismiss: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
  clear: () => set({ items: [] }),
}))

/**
 * App-wide notifications. Pages call `toast.success('Đã lưu')` instead of
 * keeping their own toast state; `<Toaster />` (mounted by the portal shell)
 * renders them.
 */
export const toast = {
  success: (message: string, options?: ToastOptions) => useToastStore.getState().push('success', message, options),
  info: (message: string, options?: ToastOptions) => useToastStore.getState().push('info', message, options),
  warning: (message: string, options?: ToastOptions) => useToastStore.getState().push('warning', message, options),
  /** High-priority operational alert (e.g. kitchen rejected an item) with longer duration & optional action button. */
  alert: (message: string, options?: ToastOptions) =>
    useToastStore.getState().push('error', message, { prominent: true, durationMs: 15_000, ...options }),
  /** Accepts a message or any error (normalised to its user-facing message). */
  error: (error: unknown, fallback = 'Đã có lỗi xảy ra. Vui lòng thử lại.', options?: ToastOptions) =>
    useToastStore
      .getState()
      .push('error', typeof error === 'string' ? error : (normalizeApiError(error).message || fallback), options),
}

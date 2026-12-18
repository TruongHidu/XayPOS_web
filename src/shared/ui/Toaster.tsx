import { createPortal } from 'react-dom'
import { Icon, type IconName } from './Icon'
import { useToastStore, type ToastTone } from './toast'

const icons: Record<ToastTone, IconName> = { success: 'check', error: 'warning', info: 'info', warning: 'warning' }

export function Toaster() {
  const items = useToastStore((state) => state.items)
  const dismiss = useToastStore((state) => state.dismiss)
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className="ui-toaster" aria-live="polite">
      {items.map((item) => (
        <div
          key={item.id}
          className={`ui-toast ui-toast-${item.tone}${item.prominent ? ' ui-toast-prominent' : ''}`}
          role={item.tone === 'error' || item.prominent ? 'alert' : 'status'}
        >
          <Icon name={icons[item.tone]} size={18} />
          <div className="ui-toast-body">
            <span className="ui-toast-message">{item.message}</span>
            {item.action && (
              <div className="ui-toast-actions">
                <button
                  type="button"
                  className="ui-toast-action-btn"
                  onClick={() => {
                    item.action?.onClick()
                    dismiss(item.id)
                  }}
                >
                  {item.action.label}
                </button>
              </div>
            )}
          </div>
          <button type="button" className="ui-icon-button" aria-label="Đóng thông báo" onClick={() => dismiss(item.id)}>
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  )
}

import { useState } from 'react'
import { Modal } from '../../../shared/components/AdminUi'
import { Notice } from '../../../shared/ui/Display'
import type { KitchenItem } from '../schemas'
import { formatQty, seatingLabel, shortOrderCode } from '../utils/kitchenModel'

interface PresetReason {
  id: 'ingredients' | 'soldout' | 'incident' | 'custom'
  label: string
  text: string
  defaultOutOfStock: boolean
}

const PRESETS: PresetReason[] = [
  { id: 'ingredients', label: 'Hết nguyên liệu', text: 'Hết nguyên liệu', defaultOutOfStock: true },
  { id: 'soldout', label: 'Hết món', text: 'Hết món', defaultOutOfStock: true },
  { id: 'incident', label: 'Sự cố chế biến', text: 'Sự cố chế biến', defaultOutOfStock: false },
  { id: 'custom', label: 'Lý do khác', text: '', defaultOutOfStock: false },
]

export interface KitchenRejectDialogProps {
  item: KitchenItem
  canMarkOutOfStock: boolean
  busy: boolean
  error: string | null
  onConfirm: (payload: { reason: string; markOutOfStock: boolean }) => void
  onCancel: () => void
}

export function KitchenRejectDialog({
  item,
  canMarkOutOfStock,
  busy,
  error,
  onConfirm,
  onCancel,
}: KitchenRejectDialogProps) {
  const [preset, setPreset] = useState<PresetReason['id']>('ingredients')
  const [reason, setReason] = useState('Hết nguyên liệu')
  const [markOutOfStock, setMarkOutOfStock] = useState(canMarkOutOfStock)
  const [validationError, setValidationError] = useState<string | null>(null)

  const trimmed = reason.trim()
  const isCooking = item.itemStatus === 'COOKING'
  const seating = seatingLabel(item)

  const selectPreset = (next: PresetReason) => {
    setPreset(next.id)
    setValidationError(null)
    if (next.id === 'custom') {
      if (PRESETS.some((p) => p.text === reason.trim())) setReason('')
    } else {
      setReason(next.text)
    }
    if (canMarkOutOfStock) {
      setMarkOutOfStock(next.defaultOutOfStock)
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    if (trimmed.length === 0) {
      setValidationError('Vui lòng nhập lý do từ chối món.')
      return
    }
    if (trimmed.length > 1000) {
      setValidationError('Lý do từ chối tối đa 1000 ký tự.')
      return
    }
    setValidationError(null)
    onConfirm({
      reason: trimmed,
      markOutOfStock: canMarkOutOfStock ? markOutOfStock : false,
    })
  }

  return (
    <Modal title="Từ chối / Báo hết món" onClose={busy ? () => undefined : onCancel} className="kds-reject-modal">
      <form className="modal-form kds-reject-form" onSubmit={handleSubmit}>
        <div className="kds-reject-summary">
          <div className="kds-reject-summary-head">
            <span className="kds-reject-qty">{formatQty(item.quantity)}</span>
            <div className="kds-reject-summary-info">
              <strong>
                {item.itemName} <span className="ui-muted-cell">({item.unit})</span>
              </strong>
              <div className="kds-reject-meta">
                <span>{seating}</span>
                <span>·</span>
                <span className="kds-order-code" title={item.orderCode}>
                  {shortOrderCode(item.orderCode)}
                </span>
                <span className={`ui-badge ${isCooking ? 'ui-badge-warning' : 'ui-badge-neutral'}`}>
                  {isCooking ? 'Đang nấu' : 'Chờ nấu'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {isCooking && (
          <Notice tone="warning">
            Nếu món có theo dõi tồn kho, nguyên liệu đã xuất sẽ được ghi nhận là hao hụt (không hoàn lại kho).
          </Notice>
        )}

        <div className="kds-reject-section">
          <span className="kds-reject-label">Chọn nhanh lý do</span>
          <div className="kds-reason-chips" role="radiogroup" aria-label="Lý do từ chối món">
            {PRESETS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={preset === option.id}
                disabled={busy}
                className={`ui-chip ${preset === option.id ? 'ui-chip-active' : ''}`}
                onClick={() => selectPreset(option)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <label className="field kds-reject-field">
          <span className="kds-reject-field-head">
            <span>
              Lý do chi tiết <span className="ui-required">*</span>
            </span>
            <span className="ui-muted-cell">{reason.length}/1000</span>
          </span>
          <textarea
            value={reason}
            maxLength={1000}
            rows={3}
            disabled={busy}
            placeholder="Nhập lý do để phục vụ báo lại cho khách..."
            onChange={(event) => {
              const value = event.target.value
              setReason(value)
              if (validationError && value.trim().length > 0) setValidationError(null)
              const matched = PRESETS.find((p) => p.id !== 'custom' && p.text === value.trim())
              setPreset(matched ? matched.id : 'custom')
            }}
          />
        </label>

        {canMarkOutOfStock && (
          <label className="kds-oos-checkbox">
            <input
              type="checkbox"
              checked={markOutOfStock}
              disabled={busy}
              onChange={(event) => setMarkOutOfStock(event.target.checked)}
            />
            <span>
              <strong>Đánh dấu món tạm hết hàng trên thực đơn (OUT_OF_STOCK)</strong>
              <small className="ui-muted-cell">
                Thu ngân và khách QR sẽ không thể chọn thêm món này cho đến khi mở bán lại.
              </small>
            </span>
          </label>
        )}

        {(validationError || error) && (
          <div className="general-error" role="alert">
            {validationError ?? error}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="button button-ghost" disabled={busy} onClick={onCancel}>
            Hủy
          </button>
          <button type="submit" className="button button-danger-solid" disabled={busy || trimmed.length === 0}>
            {busy ? 'Đang xử lý…' : 'Xác nhận từ chối'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

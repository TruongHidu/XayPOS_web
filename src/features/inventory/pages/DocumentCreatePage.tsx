import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useTenantAccess } from '../../../shared/access/useTenantAccess'
import { newIdempotencyKey } from '../../../shared/api/idempotency'
import { useTenantMutation } from '../../../shared/api/useTenantMutation'
import { tenantError } from '../../../shared/errors/tenantErrorMessages'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { Notice, PageTitle, Panel } from '../../../shared/ui/Display'
import { Field, MoneyField, NumberInput, SelectField, TextAreaField } from '../../../shared/ui/FormFields'
import { Icon } from '../../../shared/ui/Icon'
import { MutationError } from '../../../shared/ui/MutationError'
import { formatVnd } from '../../../shared/utils/adminFormatting'
import {
  DOCUMENT_TOTAL_COST_LIMIT_EXCLUSIVE,
  inventoryApi,
  inventoryKeys,
  LINE_TOTAL_COST_LIMIT_EXCLUSIVE,
  MAX_STOCK_DOCUMENT_LINES,
  type DocumentLineInput,
} from '../api/inventoryApi'
import { StockItemPicker } from '../components/InventoryCommon'
import { useWarehouses } from '../hooks/useWarehouses'
import { writableDocumentTypes } from '../policies/inventoryAccessPolicy'
import type { DocumentType } from '../schemas'
import { documentTypeLabels } from '../utils/inventoryLabels'
import '../inventory.css'

interface Line {
  itemId: string
  name: string
  unit: string
  quantity: number | null
  unitCost: number | null
  allowZeroCost: boolean
  direction: 'INCREASE' | 'DECREASE'
  note: string
}

const isLineAmountOverflow = (quantity: number | null, unitCost: number | null) => {
  if (quantity === null || quantity <= 0 || unitCost === null || unitCost < 0) return false
  const lineTotal = quantity * unitCost
  return !Number.isFinite(lineTotal) || lineTotal >= LINE_TOTAL_COST_LIMIT_EXCLUSIVE
}

const unclear = (error: unknown) => {
  const failure = tenantError(error)
  return failure.isNetworkError || (failure.status ?? 0) >= 500 || !failure.status
}

/**
 * New stock document. Saves a DRAFT with an Idempotency-Key tied to its exact
 * content: retrying the same content after a timeout reuses the key, so the
 * document is never created twice.
 */
export function DocumentCreatePage() {
  const { access } = useTenantAccess()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const warehouses = useWarehouses()
  const writable = writableDocumentTypes(access)
  const requested = params.get('type') as DocumentType | null
  const [type, setType] = useState<DocumentType>(requested && writable.includes(requested) ? requested : (writable[0] ?? 'RECEIPT'))
  const [warehouseId, setWarehouseId] = useState(params.get('warehouseId') ?? '')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<Line[]>(() =>
    params.get('itemId') && params.get('name')
      ? [{ itemId: params.get('itemId')!, name: params.get('name')!, unit: params.get('unit') ?? '', quantity: null, unitCost: null, allowZeroCost: false, direction: 'INCREASE', note: '' }]
      : [],
  )
  const keys = useRef(new Map<string, string>())
  const [confirming, setConfirming] = useState(false)
  const selectedWarehouse = warehouseId || warehouses.defaultWarehouse?.id || ''
  const cleanLines = lines.filter((line): line is Line => Boolean(line && line.itemId))

  const body = {
    documentType: type,
    warehouseId: selectedWarehouse,
    note: note.trim() || undefined,
    items: cleanLines.map<DocumentLineInput>((line) => ({
      itemId: line.itemId,
      quantity: line.quantity ?? 0,
      ...(type === 'RECEIPT'
        ? {
            unitCost: line.unitCost ?? 0,
            ...(line.unitCost === 0 && line.allowZeroCost ? { allowZeroCost: true } : {}),
          }
        : line.unitCost !== null
          ? { unitCost: line.unitCost }
          : {}),
      ...(type === 'ADJUSTMENT' ? { adjustmentDirection: line.direction } : {}),
      ...(line.note.trim() ? { note: line.note.trim() } : {}),
    })),
  }
  const keyFor = (payload: string) => {
    if (!keys.current.has(payload)) keys.current.set(payload, newIdempotencyKey())
    return keys.current.get(payload)!
  }

  const save = useTenantMutation({
    mutationFn: async (s, input: { confirm: boolean }) => {
      const payload = JSON.stringify(body)
      const created = await inventoryApi.createDocument(s, body, keyFor(payload))
      return input.confirm ? inventoryApi.confirmDocument(s, created.id, created.version) : created
    },
    invalidate: (s) => [inventoryKeys.root(s)],
    success: (doc) => (doc.status === 'CONFIRMED' ? `Đã xác nhận ${doc.documentCode}; tồn kho đã cập nhật.` : `Đã lưu nháp ${doc.documentCode}.`),
    onSuccess: (doc) => navigate(`/app/inventory/stock-documents/${encodeURIComponent(doc.id)}`, { replace: true }),
  })

  const total = cleanLines.reduce((sum, line) => sum + (line.quantity ?? 0) * (line.unitCost ?? 0), 0)
  const totalOutOfRange = !Number.isFinite(total) || total >= DOCUMENT_TOTAL_COST_LIMIT_EXCLUSIVE
  const atLineLimit = cleanLines.length >= MAX_STOCK_DOCUMENT_LINES
  const invalidLine =
    cleanLines.length > MAX_STOCK_DOCUMENT_LINES ||
    totalOutOfRange ||
    cleanLines.some((line) => {
      if (!line.quantity || line.quantity <= 0) return true
      if (line.unitCost !== null && line.unitCost < 0) return true
      if (type === 'RECEIPT' && (line.unitCost === null || (line.unitCost === 0 && !line.allowZeroCost))) return true
      if (isLineAmountOverflow(line.quantity, line.unitCost)) return true
      return false
    })
  const updateLine = (index: number, patch: Partial<Line>) =>
    setLines((current) =>
      current.map((line, i) => {
        if (i !== index) return line
        const next = { ...line, ...patch }
        if ('unitCost' in patch && patch.unitCost !== 0) next.allowZeroCost = false
        return next
      }),
    )
  const changeHeader = (apply: () => void) => {
    if (lines.length === 0 || window.confirm('Đổi loại phiếu hoặc kho sẽ bỏ các dòng đang nhập. Tiếp tục?')) {
      apply()
      setLines([])
    }
  }

  if (writable.length === 0) return <Notice tone="warning">Bạn cần quyền nhập, xuất hoặc điều chỉnh kho để tạo phiếu.</Notice>
  const warehouseOptions = (warehouses.data ?? []).filter((w) => w.active).map((w) => ({ value: w.id, label: `${w.name} (${w.code})${w.isDefault ? ' · mặc định' : ''}` }))

  return (
    <div className="ui-page">
      <Link to="/app/inventory/stock-documents" className="muted" style={{ fontSize: 14 }}>
        ← Chứng từ kho
      </Link>
      <PageTitle title={`Tạo phiếu ${documentTypeLabels[type].toLowerCase()}`} description="Phiếu được lưu nháp; chỉ khi xác nhận tồn kho mới thay đổi." />
      <Panel>
        <div className="ui-form-grid">
          <SelectField
            label="Loại phiếu"
            required
            value={type}
            options={writable.map((t) => ({ value: t, label: documentTypeLabels[t] }))}
            onChange={(event) => changeHeader(() => setType(event.target.value as DocumentType))}
          />
          <SelectField
            label="Kho"
            required
            value={selectedWarehouse}
            placeholder={warehouseOptions.length ? undefined : 'Chưa có kho đang hoạt động'}
            options={warehouseOptions}
            onChange={(event) => changeHeader(() => setWarehouseId(event.target.value))}
          />
          <TextAreaField label="Ghi chú" className="ui-span-2" rows={2} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </Panel>
      <Panel title={`Hàng hóa (${cleanLines.length}/${MAX_STOCK_DOCUMENT_LINES})`}>
        <div className="inv-lines">
          {cleanLines.map((line, index) => {
            const lineOverflow = isLineAmountOverflow(line.quantity, line.unitCost)
            const unitCostError =
              line.unitCost !== null && line.unitCost < 0
                ? 'Đơn giá không được âm.'
                : type === 'RECEIPT' && line.unitCost === null && line.quantity !== null && line.quantity > 0
                  ? 'Vui lòng nhập đơn giá nhập kho.'
                  : undefined
            return (
              <div className={type === 'ADJUSTMENT' ? 'inv-line inv-line-adjustment' : 'inv-line'} key={line.itemId}>
                <div className="inv-line-name">
                  <strong>{line.name}</strong>
                  <small>Đơn vị: {line.unit}</small>
                </div>
                <Field label="Số lượng" required htmlFor={`qty-${line.itemId}`} error={line.quantity !== null && line.quantity <= 0 ? '> 0' : undefined}>
                  <NumberInput id={`qty-${line.itemId}`} decimals={3} suffix={line.unit} value={line.quantity} onChange={(quantity) => updateLine(index, { quantity })} />
                </Field>
                {type === 'ADJUSTMENT' && (
                  <SelectField
                    label="Hướng"
                    value={line.direction}
                    options={[
                      { value: 'INCREASE', label: 'Tăng tồn' },
                      { value: 'DECREASE', label: 'Giảm tồn' },
                    ]}
                    onChange={(event) => updateLine(index, { direction: event.target.value as Line['direction'] })}
                  />
                )}
                <MoneyField
                  label={`Đơn giá / ${line.unit}`}
                  required={type === 'RECEIPT'}
                  placeholder={type === 'RECEIPT' ? undefined : 'Tự lấy theo giá vốn hiện tại'}
                  value={line.unitCost}
                  error={unitCostError}
                  onChange={(unitCost) => updateLine(index, { unitCost })}
                />
                <Field label="Ghi chú dòng" htmlFor={`note-${line.itemId}`}>
                  <input id={`note-${line.itemId}`} maxLength={1000} value={line.note} onChange={(event) => updateLine(index, { note: event.target.value })} />
                </Field>
                <button type="button" className="ui-icon-button" aria-label={`Bỏ ${line.name}`} style={{ marginTop: 24 }} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>
                  <Icon name="trash" size={16} />
                </button>
                {type === 'RECEIPT' && line.unitCost === 0 && (
                  <label className="inv-zero-cost-check">
                    <input
                      type="checkbox"
                      checked={line.allowZeroCost}
                      onChange={(event) => updateLine(index, { allowZeroCost: event.target.checked })}
                    />
                    <span>Xác nhận nhập giá 0đ — thao tác này sẽ kéo giảm giá vốn bình quân gia quyền</span>
                  </label>
                )}
                {lineOverflow && (
                  <p className="inv-line-error" role="alert">
                    Thành tiền dòng vượt quá giới hạn cho phép.
                  </p>
                )}
              </div>
            )
          })}
          <StockItemPicker
            exclude={new Set(cleanLines.map((line) => line.itemId))}
            disabled={atLineLimit}
            disabledTitle="Phiếu kho thủ công tối đa 100 dòng"
            onPick={(item) =>
              setLines((current) =>
                current.length >= MAX_STOCK_DOCUMENT_LINES
                  ? current
                  : [...current, { itemId: item.itemId, name: item.name, unit: item.baseUnit, quantity: null, unitCost: null, allowZeroCost: false, direction: 'INCREASE', note: '' }],
              )
            }
          />
          {cleanLines.length === 0 && <p className="form-hint">Chưa có dòng hàng hóa. Có thể lưu nháp rỗng và bổ sung sau.</p>}
          {atLineLimit && <p className="form-hint">Phiếu kho thủ công tối đa {MAX_STOCK_DOCUMENT_LINES} dòng.</p>}
        </div>
      </Panel>
      {totalOutOfRange && <Notice tone="danger">Tổng giá trị phiếu vượt quá giới hạn cho phép.</Notice>}
      <MutationError error={save.error} />
      {save.error && unclear(save.error) && (
        <Notice tone="info">Chưa rõ phiếu đã được lưu hay chưa. Nội dung được giữ nguyên; bấm lưu lại sẽ không tạo trùng phiếu.</Notice>
      )}
      <div className="inv-sticky-bar">
        <span className="inv-sticky-info">
          {lines.length} dòng{type === 'RECEIPT' ? ` · tổng ${formatVnd(total)}` : ''}
        </span>
        <button type="button" className="button button-ghost" disabled={save.isPending || !selectedWarehouse || invalidLine} onClick={() => save.mutate({ confirm: false })}>
          Lưu nháp
        </button>
        <button
          type="button"
          className="button button-primary"
          disabled={save.isPending || !selectedWarehouse || invalidLine || lines.length === 0}
          onClick={() => setConfirming(true)}
        >
          {save.isPending ? 'Đang lưu…' : 'Lưu và xác nhận'}
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title={`Xác nhận phiếu ${documentTypeLabels[type].toLowerCase()}?`}
          confirmLabel="Lưu và xác nhận"
          message={`${lines.length} dòng hàng hóa. Tồn kho thay đổi ngay khi xác nhận và phiếu không sửa được nữa.`}
          busy={save.isPending}
          onConfirm={() => save.mutate({ confirm: true }, { onSettled: () => setConfirming(false) })}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  )
}

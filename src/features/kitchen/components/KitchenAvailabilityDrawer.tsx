import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTenantAccess } from '../../../shared/access/useTenantAccess'
import { useTenantMutation } from '../../../shared/api/useTenantMutation'
import { Drawer } from '../../../shared/ui/Drawer'
import { StatusBadge } from '../../../shared/ui/Display'
import { SearchInput } from '../../../shared/ui/FilterBar'
import { toast } from '../../../shared/ui/toast'
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../shared/components/AdminUi'
import { tenantError } from '../../../shared/errors/tenantErrorMessages'
import { menuAdminApi, menuKeys } from '../../menu/api/menuAdminApi'
import type { MenuItem } from '../../menu/adminSchemas'
import { orderKeys } from '../../order/api/orderKeys'

type AvailabilityFilter = '' | 'OUT_OF_STOCK'

export interface KitchenAvailabilityDrawerProps {
  initialSearch?: string
  onClose: () => void
}

/**
 * Slide-over menu availability panel for Kitchen staff (MENU_VIEW + MENU_AVAILABILITY_UPDATE).
 * Allows quick 1-tap toggle between OUT_OF_STOCK and AVAILABLE without needing MENU_UPDATE.
 */
export function KitchenAvailabilityDrawer({ initialSearch = '', onClose }: KitchenAvailabilityDrawerProps) {
  const { scope } = useTenantAccess()
  const [search, setSearch] = useState(initialSearch)
  const [filter, setFilter] = useState<AvailabilityFilter>(initialSearch ? '' : 'OUT_OF_STOCK')

  const criteria = {
    q: search.trim(),
    groupId: '',
    active: 'true' as const,
    availabilityStatus: filter,
    page: 0,
    sortBy: 'name' as const,
    direction: 'asc' as const,
  }

  const query = useQuery({
    queryKey: menuKeys.itemList(scope, criteria),
    queryFn: ({ signal }) => menuAdminApi.items(scope!, criteria, signal),
    enabled: !!scope,
  })

  const toggle = useTenantMutation({
    mutationFn: (s, item: MenuItem) =>
      menuAdminApi.setAvailability(
        s,
        item.id,
        item.version,
        item.availabilityStatus === 'AVAILABLE' ? 'OUT_OF_STOCK' : 'AVAILABLE',
      ),
    invalidate: (s) => [menuKeys.items(s), orderKeys.menus(s)],
    success: (updated) =>
      updated.availabilityStatus === 'AVAILABLE'
        ? `${updated.name}: đã mở bán lại.`
        : `${updated.name}: đã chuyển sang Tạm hết hàng.`,
  })

  const items = query.data?.content ?? []

  return (
    <Drawer
      title="Tình trạng món trên thực đơn"
      subtitle="Bật lại món khi bếp đã bổ sung nguyên liệu hoặc tạm khóa món hết hàng."
      onClose={onClose}
      width="md"
    >
      <div className="kds-avail-drawer">
        <div className="kds-avail-controls">
          <div className="kds-avail-filter" role="group" aria-label="Lọc tình trạng món">
            <button
              type="button"
              aria-pressed={filter === 'OUT_OF_STOCK'}
              onClick={() => setFilter('OUT_OF_STOCK')}
            >
              Đang tạm hết
            </button>
            <button type="button" aria-pressed={filter === ''} onClick={() => setFilter('')}>
              Tất cả món đang bán
            </button>
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Tìm tên món…" delayMs={200} />
        </div>

        {query.isLoading ? (
          <LoadingSkeleton rows={5} />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={filter === 'OUT_OF_STOCK' ? 'Không có món nào đang tạm hết' : 'Không tìm thấy món phù hợp'}
            description={
              filter === 'OUT_OF_STOCK'
                ? 'Tất cả các món trên thực đơn hiện đều đang mở bán.'
                : 'Thử đổi từ khóa tìm kiếm.'
            }
          />
        ) : (
          <ul className="kds-avail-list">
            {items.map((item) => {
              const isOut = item.availabilityStatus === 'OUT_OF_STOCK'
              const itemBusy = toggle.isPending && toggle.variables?.id === item.id
              return (
                <li key={item.id} className={`kds-avail-row ${isOut ? 'is-oos' : ''}`}>
                  <div className="kds-avail-info">
                    <strong>{item.name}</strong>
                    <span className="ui-muted-cell">
                      {item.group?.name ? `${item.group.name} · ` : ''}
                      {item.baseUnit}
                    </span>
                  </div>
                  <div className="kds-avail-actions">
                    <StatusBadge tone={isOut ? 'danger' : 'success'}>
                      {isOut ? 'Tạm hết hàng' : 'Đang bán'}
                    </StatusBadge>
                    <button
                      type="button"
                      className={isOut ? 'button button-small button-primary' : 'button button-small button-danger'}
                      disabled={itemBusy}
                      onClick={() =>
                        toggle.mutate(item, {
                          onError: (err) => toast.error(tenantError(err).message),
                        })
                      }
                    >
                      {itemBusy ? 'Đang lưu…' : isOut ? 'Mở bán lại' : 'Báo tạm hết'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Drawer>
  )
}

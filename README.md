# Xây POS Web — System Admin

Portal nhà hàng dùng `/app/*`, đường dẫn giống app Flutter. Ví dụ: `/app/order-create` để gọi món tại bàn hoặc mang đi, `/app/orders` để xem và vận hành đơn theo quyền. Link cũ `/cashier/*` vẫn tự chuyển hướng.
Sidebar, route, guard và trang mặc định sau đăng nhập đều sinh từ [`src/portals/app/sections.tsx`](src/portals/app/sections.tsx). Tiến độ đưa từng chức năng của app lên web và checklist thêm module mới nằm trong [docs/app-parity.md](docs/app-parity.md). Xem [tài liệu Cashier Order](docs/cashier-order.md)
về API, feature, idempotency, version và các giới hạn MVP.

Prompt dựng giao diện web Cashier gọi món và thanh toán theo ảnh tham chiếu:
[pos-ui-implementation-prompt.md](docs/pos-ui-implementation-prompt.md).
API cashier đã hỗ trợ SUBMIT từ bàn, active-order, gọi thêm có idempotency;
adapter payment đã có để nối vào giao diện thu tiền. Các adapter KDS/complete/close
đã có nhưng nằm ngoài phạm vi prompt giao diện Cashier.

Prompt triển khai giao diện khách gọi món qua QR bàn hoặc menu mang đi:
[customer-qr-order-implementation-prompt.md](docs/customer-qr-order-implementation-prompt.md).
Đã triển khai `/qr/:qrToken`, `/menu/:menuToken` và trang receipt cho khách,
gồm giỏ món, guest access và gửi yêu cầu chờ nhân viên duyệt. Tải lại trong cùng
tab khôi phục guest ban đầu và các yêu cầu của chính guest đó bằng `sessionStorage`,
tách theo backend và đúng QR/link menu; backend vẫn kiểm tra quyền xem mỗi yêu cầu.
Đóng tab, xóa dữ liệu phiên, hết hạn hoặc bị thu hồi quyền sẽ không khôi phục được.
Không tự cấp guest mới để đọc yêu cầu cũ hoặc tự gửi lại món sau reload. Xem
[tài liệu triển khai và ảnh kiểm tra](docs/customer-qr-order.md).

Cashier nhận yêu cầu khách tại cột **Chờ xác nhận → Khách gọi qua QR** trong
`/app/orders`, có xem chi tiết, duyệt/từ chối và tự cập nhật hàng đợi.
Xem [tài liệu xác nhận QR](docs/cashier-qr-review.md).

Cashier hỗ trợ in bill tạm tính, bill đã thanh toán và in lại theo mẫu 80 mm bằng một lần bấm, từ chi tiết đơn hoặc sau thu tiền. Chỉ yêu cầu kiểm tra bill nếu dữ liệu đơn vừa thay đổi. Xem [hướng dẫn in bill, quyền và cấu hình máy in](docs/bill-printing.md).

Cashier đã đồng bộ `recipeEnabled`/`costConfigured` của private menu và lỗi chấp nhận món theo backend Phase 1. Xem [tích hợp công thức và cấu hình giá vốn](docs/recipe-cost-config.md) về cache cũ, giỏ/idempotency, public QR và các chức năng quản lý không nằm trên web.

Luồng khách mới: `/` là trang giới thiệu; `/register` tạo OWNER + nhà hàng; `/onboarding` thiết lập nhà hàng, chọn gói và tạo đơn mua; `/onboarding/purchases/:purchaseId` xem, hủy đơn và tạo mã VietQR chuyển khoản (render từ `instructions.qrPayload`, chỉ khi backend trả `CREATE_PAYMENT_ATTEMPT`). Mã được tạo tự động một lần ngay sau khi xác nhận gói; tải lại trang hay mở lại đơn không tự tạo thêm, khi đó chủ quán bấm nút tạo mã. Trang poll đơn mỗi 4 giây khi có mã QR còn hiệu lực hoặc đơn đang chờ kích hoạt. OWNER chưa có gói được chuyển về `/onboarding`. Backend chưa có webhook (Phase 4) nên đơn chưa tự chuyển sang PAID sau khi chuyển khoản. Tạo đơn và QR cần backend chạy với `SUBSCRIPTION_PURCHASE_ACCEPT_NEW=true` và cấu hình `SEPAY_*`.

React + TypeScript SPA cho `SUPER_ADMIN`, cùng auth shell cho tenant POS và public QR flow. Phần System Admin dùng API thật, React Query cho server state và URL làm nguồn trạng thái cho các bộ lọc danh sách.

## Chạy local

```bash
npm install
copy .env.example .env # Windows; dùng cp trên macOS/Linux
npm run dev
```

Vite chạy tại `http://localhost:3000`. API mặc định là `http://localhost:8080/api/v1`; đổi bằng `VITE_API_BASE_URL`. Backend cần cho phép CORS từ `http://localhost:3000`.

Trang đăng ký có CAPTCHA Cloudflare Turnstile khi `VITE_TURNSTILE_SITE_KEY` có giá trị; token được gửi trong header `X-Captcha-Token`. `.env.example` dùng site key test `1x00000000000000000000AA` (luôn qua, chạy được trên localhost), đi cùng secret test `1x0000000000000000000000000000000AA` ở backend. Để trống thì đăng ký không cần CAPTCHA. Chi tiết backend: `docs/auth-captcha.md` trong repo `XayPOS_be`.

Khi backend bật xác minh email, đăng ký trả `202` thay vì `201`: trang chuyển sang bước nhập mã 6 số (`features/auth/components/VerifyEmailStep.tsx`), có nút gửi lại mã đếm ngược. Đúng mã thì đăng nhập và vào onboarding. Backend tắt xác minh thì vẫn đăng nhập ngay như cũ. Chi tiết: `docs/auth-email-verification.md` trong repo `XayPOS_be`.

```bash
npm run lint
npm run lint:eslint
npm test
npm run build
```

## Admin routes

- `/admin/dashboard`: dashboard summary từ `GET /admin/dashboard/summary`; chỉ hiển thị các số backend trả về, không tự suy diễn revenue/MRR/ARR/churn/payment.
- `/admin/restaurants`: list có search, status filter, pagination và sort; criteria được đồng bộ vào URL.
- `/admin/restaurants/:restaurantId`: detail nhà hàng, OWNER/users summary, effective/latest subscription và đổi status qua `PATCH`.
- `/admin/subscriptions`: global subscription list có search, filter, effective flag, pagination và sort.
- `/admin/restaurants/:restaurantId/subscriptions`: lịch sử subscription của một nhà hàng.
- `/admin/restaurants/:restaurantId/subscriptions/:subscriptionId`: detail và immutable feature snapshot.
- `/admin/subscriptions/operations`: tạo `PENDING`, activate, change package và cancel bằng UUID đã biết.
- `/admin/features`: catalog feature, search/filter, create/update/deactivate.
- `/admin/features/:featureCode`: feature detail, code immutable và link update theo permission.
- `/admin/packages`: catalog package, search/filter, create/update/deactivate.
- `/admin/packages/:packageCode`: package detail và mapping feature với `limits` là plain JSON object.
- `/admin/audit-logs`: audit log read-only, filter theo scope/actor/action/entity/time và xem `beforeData`/`afterData` redacted.
- `/403`: trạng thái forbidden dùng chung cho route/permission guard.

## API modules

API được tách theo domain tại `src/features/admin/api`, không có `AdminService` tổng hợp và component không gọi Axios trực tiếp.

| Module                  | Endpoint chính                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `adminDashboardApi`     | `GET /admin/dashboard/summary`                                                                  |
| `restaurantsApi`        | `GET /admin/restaurants`, `GET /admin/restaurants/{id}`, `PATCH /admin/restaurants/{id}/status` |
| `adminSubscriptionsApi` | `GET /admin/subscriptions`, list/detail theo restaurant, create/activate/change-package/cancel  |
| `featuresApi`           | list/detail/create/update feature                                                               |
| `packagesApi`           | list/detail/create/update và add/remove feature mapping                                         |
| `auditApi`              | `GET /admin/audit-logs`                                                                         |

Mọi query key nằm trong `adminKeys.ts`; mutation thành công invalidate các list/detail/dashboard liên quan. Query retry chỉ áp dụng cho network/5xx, không retry lỗi validation, 403 hay 404.

## Permission và bảo mật

Admin route yêu cầu `SUPER_ADMIN` và `restaurantId === null`. Các permission được áp dụng như sau:

- `ADMIN_DASHBOARD_VIEW`: dashboard.
- `RESTAURANT_VIEW` / `RESTAURANT_MANAGE`: xem / đổi status nhà hàng.
- `SUBSCRIPTION_VIEW` / `SUBSCRIPTION_MANAGE`: xem / tạo và vận hành subscription.
- `PACKAGE_VIEW` / `PACKAGE_MANAGE`: xem / sửa feature, package và mapping.
- `AUDIT_VIEW`: xem audit log.

Menu được ẩn theo permission, route vẫn được guard và mutation cũng kiểm tra permission ở handler. Tất cả domain API dùng Axios client chung của Phase 1:

- access token chỉ ở memory;
- refresh token nằm trong cookie `HttpOnly; SameSite=Strict` do backend đặt (header `X-Auth-Transport: cookie`), JavaScript không đọc được; đóng tab hay mở tab mới vẫn giữ phiên tới khi refresh token hết hạn (30 ngày);
- `localStorage` chỉ giữ cờ `pos.session` (không phải token) để bỏ qua refresh với khách chưa đăng nhập và đồng bộ đăng xuất giữa các tab;
- refresh dùng single-flight coordinator trong tab và Web Locks giữa các tab, vì backend coi việc dùng lại refresh token đã xoay vòng là bị đánh cắp;
- business `403` không bị refresh/logout nhầm;
- logout clear auth state và TanStack Query cache.

## Nghiệp vụ quan trọng

- Feature/package chỉ deactivate bằng `active=false`, không hard-delete.
- Package mapping mới chỉ chọn feature active và validate `limits` là JSON object.
- Subscription detail hiển thị snapshot từ response, không join lại catalog hiện tại để thay thế snapshot cũ.
- `change-package` kết thúc subscription cũ và tạo subscription mới theo backend contract; `autoRenew` chỉ là dữ liệu lưu trữ, chưa phải thanh toán/gia hạn tự động.
- Chuyển thời gian từ `datetime-local` sang ISO-8601 UTC; UI ghi rõ `startAt` inclusive và `endAt` exclusive.
- Audit log không có mutation UI và giữ nguyên marker `[REDACTED]` từ backend.

## Contract và giới hạn

Repository hiện không chứa `docs/openapi/admin-api.yaml` hoặc `docs/admin-api.md`; phần admin được triển khai theo contract trong yêu cầu đã cung cấp. Frontend không thêm endpoint ngoài contract và không dùng production mock data. MSW chỉ được dùng trong test.

POS, quản lý đơn, thanh toán và public QR đã có giao diện; cashier duyệt yêu cầu QR tại màn hình đơn. Các module quản lý (bếp, thực đơn, bàn, nhân viên, kho, báo cáo, sổ thu chi, cài đặt) đã có trên web, đủ các mục của app; tiến độ và checklist thêm module mới ở [docs/app-parity.md](docs/app-parity.md). Backend vẫn cần bảo đảm các quy tắc domain tương ứng, đặc biệt snapshot bất biến và mọi transition `EXPIRED` đi qua service expiration dùng chung.

## Kiểm thử

Cashier hỗ trợ staff realtime qua native WebSocket/STOMP; bật bằng `VITE_REALTIME_ENABLED=true`. Xem [cấu hình, kiến trúc và kịch bản kiểm thử realtime](docs/staff-realtime.md). Public QR và admin giữ luồng HTTP riêng; tắt realtime vẫn sử dụng REST/polling.

Test hiện có bao phủ auth/interceptor/routing, permission guards, API path/DTO, feature/package CRUD, dashboard, restaurant list/detail, subscription list/detail/operations và audit validation/read-only/redaction. Chạy toàn bộ bằng `npm test`.

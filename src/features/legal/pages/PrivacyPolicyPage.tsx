import { Link } from 'react-router-dom'
import { LegalLayout, type LegalTocItem } from '../components/LegalLayout'
import { LEGAL_CONFIG } from '../legalConfig'
import { useLegalLang } from '../useLegalLang'

const TOC_VI: LegalTocItem[] = [
  { id: 'pham-vi', label: '1. Đơn vị phát hành & Phạm vi áp dụng' },
  { id: 'du-lieu-thu-thap', label: '2. Dữ liệu chúng tôi thu thập' },
  { id: 'muc-dich', label: '3. Mục đích sử dụng & Cam kết' },
  { id: 'chia-se', label: '4. Chia sẻ dữ liệu với bên thứ ba' },
  { id: 'luu-tru-xoa', label: '5. Lưu trữ, bảo mật & Xóa tài khoản' },
  { id: 'quyen-lien-he', label: '6. Quyền của bạn & Thông tin liên hệ' },
]

const TOC_EN: LegalTocItem[] = [
  { id: 'scope', label: '1. Publisher & Scope' },
  { id: 'data-collected', label: '2. Data We Collect' },
  { id: 'purpose', label: '3. How We Use Data & Commitments' },
  { id: 'sharing', label: '4. Third-Party Sharing' },
  { id: 'retention-deletion', label: '5. Retention, Security & Account Deletion' },
  { id: 'rights-contact', label: '6. Your Rights & Contact Information' },
]

export function PrivacyPolicyPage() {
  const [lang, setLang] = useLegalLang()

  if (lang === 'en') {
    return (
      <LegalLayout
        badge="Privacy Policy"
        title="Privacy Policy"
        documentTitle={`Privacy Policy — ${LEGAL_CONFIG.appName}`}
        summary={`This Privacy Policy explains how ${LEGAL_CONFIG.appName} collects, uses, stores, and deletes information across our Android mobile application and web platform (${LEGAL_CONFIG.domain}).`}
        toc={TOC_EN}
        lang={lang}
        onLangChange={setLang}
      >
        <section className="legal-section" id="scope">
          <h2>1. Publisher &amp; Scope</h2>
          <p>
            <strong>{LEGAL_CONFIG.appName}</strong> is a restaurant Point-of-Sale (POS) SaaS platform operated by{' '}
            <strong>{LEGAL_CONFIG.publisherName}</strong>, available on Android mobile devices and on the web at{' '}
            <a href={LEGAL_CONFIG.domain} target="_blank" rel="noopener noreferrer">
              {LEGAL_CONFIG.domain}
            </a>
            .
          </p>
          <p>
            This policy applies to all restaurant owners, managers, staff members, and dine-in guests who interact with{' '}
            {LEGAL_CONFIG.appName} services.
          </p>
        </section>

        <section className="legal-section" id="data-collected">
          <h2>2. Data We Collect</h2>
          <p>We only collect data strictly necessary to operate restaurant POS workflows and secure user accounts:</p>

          <h3>2.1. Account &amp; Restaurant Information</h3>
          <ul>
            <li>
              <strong>User profile:</strong> Full name, email address, phone number, assigned role (
              <code>OWNER</code>, <code>MANAGER</code>, <code>CASHIER</code>, <code>WAITER</code>,{' '}
              <code>KITCHEN</code>), and securely hashed password.
            </li>
            <li>
              <strong>Restaurant profile:</strong> Restaurant name, restaurant code, business address, timezone, and
              currency settings.
            </li>
          </ul>

          <h3>2.2. Restaurant Operations Data</h3>
          <ul>
            <li>
              Menu categories, menu items and item photos, table layouts and active table sessions, dine-in and takeaway
              orders, table QR order requests, Kitchen Display System (KDS) tickets, inventory &amp; recipe costs,
              cashbook entries, receipts/invoices, revenue reports, and audit logs.
            </li>
            <li>
              <strong>QR Menu &amp; Table Ordering (Guests):</strong> Guests who scan a table QR code browse the menu
              and submit order requests (selected items and notes) for staff approval. No guest account registration or
              login is required.
            </li>
          </ul>

          <h3>2.3. Bank Account Information (VietQR)</h3>
          <div className="legal-callout">
            Restaurant owners may voluntarily enter their bank account details (bank name/BIN, account number, and
            account holder name) in Settings <strong>solely to generate VietQR codes</strong> so customers can pay
            bills via bank transfer. {LEGAL_CONFIG.appName} does <strong>not</strong> access bank accounts, does{' '}
            <strong>not</strong> hold funds, and does <strong>not</strong> initiate automatic debits.
          </div>

          <h3>2.4. Mobile App Permissions</h3>
          <ul>
            <li>
              <strong>Camera (<code>CAMERA</code>) and Photo Library / Media:</strong> Used <em>strictly</em> when you
              choose to take a photo or select an image from your device to upload menu item photos. We never capture
              photos in the background or use camera/media access for any other purpose.
            </li>
          </ul>

          <h3>2.5. Device Information &amp; Session Security</h3>
          <ul>
            <li>
              Basic device metadata collected by the mobile app (Android OS version, device model, and app version)
              along with session/IP details to manage active login sessions, protect account security, and detect
              unauthorized access.
            </li>
            <li>
              Anti-abuse verification during registration (Cloudflare Turnstile CAPTCHA and email verification codes
              when enabled).
            </li>
          </ul>
        </section>

        <section className="legal-section" id="purpose">
          <h2>3. How We Use Data &amp; Commitments</h2>
          <ul>
            <li>Provide, operate, and synchronize real-time POS features (table orders, KDS, cashier, reports).</li>
            <li>Authenticate users, enforce role-based access control, and maintain login session security.</li>
            <li>Provide customer support, troubleshoot technical issues, and fulfill legal/accounting obligations.</li>
          </ul>
          <div className="legal-callout">
            <strong>Zero Data Selling &amp; No Ad Tracking:</strong> {LEGAL_CONFIG.appName} does <strong>not</strong>{' '}
            sell or rent personal data to third parties and does <strong>not</strong> embed third-party advertising
            trackers.
          </div>
        </section>

        <section className="legal-section" id="sharing">
          <h2>4. Third-Party Sharing</h2>
          <p>We only share data to the minimal extent required for:</p>
          <ul>
            <li>
              <strong>Core technical infrastructure:</strong> Cloud hosting, transactional email delivery for account
              verification, and Cloudflare Turnstile bot protection during registration.
            </li>
            <li>
              <strong>Legal compliance:</strong> When required by applicable law, court order, or competent government
              authorities.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="retention-deletion">
          <h2>5. Retention, Security &amp; Account Deletion</h2>
          <p>
            You can request account deletion at any time directly inside the {LEGAL_CONFIG.appName} mobile app or on the
            web at <Link to="/account-deletion?lang=en">{LEGAL_CONFIG.domain}/account-deletion</Link>.
          </p>
          <ul>
            <li>
              <strong>Immediate effect:</strong> Upon confirmation, your account access is locked immediately and signed
              out from all devices.
            </li>
            <li>
              <strong>{LEGAL_CONFIG.gracePeriodDays}-day grace period:</strong> Within {LEGAL_CONFIG.gracePeriodDays}{' '}
              days of submitting the request, you may sign back in on the app or at{' '}
              <Link to="/account-deletion?lang=en">/account-deletion</Link> to cancel deletion and restore your account.
            </li>
            <li>
              <strong>Deletion scope by role:</strong>
              <ul>
                <li>
                  <em>Staff (MANAGER, CASHIER, WAITER, KITCHEN) or non-sole owners:</em> Only your personal account is
                  deleted/anonymized; restaurant operational data and other staff accounts remain unaffected.
                </li>
                <li>
                  <em>Sole restaurant OWNER:</em> Deleting the sole owner account requires explicit confirmation to
                  delete the entire restaurant, lock all associated staff accounts, terminate any active subscription,
                  and cancel pending package purchases.
                </li>
              </ul>
            </li>
            <li>
              <strong>Data permanently deleted/anonymized after {LEGAL_CONFIG.gracePeriodDays} days:</strong> Personal
              identifiers (full name, email address, phone number), login credentials, and personal session records.
            </li>
            <li>
              <strong>Data retained in anonymized form for legal compliance:</strong> Invoices/receipts, revenue
              reports, cashbook entries, accounting records, and audit logs are preserved in anonymized form to satisfy
              tax, accounting, and audit obligations.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="rights-contact">
          <h2>6. Your Rights &amp; Contact Information</h2>
          <p>
            You have the right to access, update, or request deletion of your personal data, and to revoke Camera or
            Photo Library permissions at any time via your Android device settings.
          </p>
          <p>
            Please also review our <Link to="/terms?lang=en">Terms of Use</Link> for service usage terms. If you have
            any privacy questions or requests, contact us at:
          </p>
          <div className="legal-contact-card">
            <dl>
              <dt>Application</dt>
              <dd>{LEGAL_CONFIG.appName}</dd>
              <dt>Publisher</dt>
              <dd>{LEGAL_CONFIG.publisherName}</dd>
              <dt>Support Email</dt>
              <dd>
                <a href={`mailto:${LEGAL_CONFIG.supportEmail}`}>{LEGAL_CONFIG.supportEmail}</a>
              </dd>
              <dt>Hotline</dt>
              <dd>
                <a href={`tel:${LEGAL_CONFIG.phone}`}>{LEGAL_CONFIG.phoneDisplay}</a> ({LEGAL_CONFIG.phone})
              </dd>
              <dt>Website</dt>
              <dd>
                <a href={LEGAL_CONFIG.domain} target="_blank" rel="noopener noreferrer">
                  {LEGAL_CONFIG.domain}
                </a>
              </dd>
            </dl>
          </div>
        </section>
      </LegalLayout>
    )
  }

  return (
    <LegalLayout
      badge="Chính sách bảo mật"
      title="Chính sách quyền riêng tư"
      documentTitle={`Chính sách quyền riêng tư — ${LEGAL_CONFIG.appName}`}
      summary={`Chính sách này giải thích cách ${LEGAL_CONFIG.appName} thu thập, sử dụng, bảo vệ và xóa dữ liệu của người dùng trên ứng dụng di động Android và nền tảng Web (${LEGAL_CONFIG.domain}).`}
      toc={TOC_VI}
      lang={lang}
      onLangChange={setLang}
    >
      <section className="legal-section" id="pham-vi">
        <h2>1. Đơn vị phát hành &amp; Phạm vi áp dụng</h2>
        <p>
          <strong>{LEGAL_CONFIG.appName}</strong> là nền tảng phần mềm quản lý bán hàng POS SaaS cho nhà hàng/quán ăn do{' '}
          <strong>{LEGAL_CONFIG.publisherNameVi}</strong> ({LEGAL_CONFIG.publisherName}) phát triển và vận hành trên ứng
          dụng di động Android và nền tảng Web tại{' '}
          <a href={LEGAL_CONFIG.domain} target="_blank" rel="noopener noreferrer">
            {LEGAL_CONFIG.domain}
          </a>
          .
        </p>
        <p>
          Chính sách này áp dụng cho tất cả chủ quán, quản lý, nhân viên nhà hàng và khách hàng gọi món qua mã QR khi sử
          dụng hệ thống {LEGAL_CONFIG.appName}.
        </p>
      </section>

      <section className="legal-section" id="du-lieu-thu-thap">
        <h2>2. Dữ liệu chúng tôi thu thập</h2>
        <p>
          Chúng tôi chỉ thu thập những dữ liệu thực sự cần thiết để vận hành các chức năng bán hàng, quản lý nhà hàng và
          bảo mật tài khoản:
        </p>

        <h3>2.1. Thông tin tài khoản &amp; nhà hàng</h3>
        <ul>
          <li>
            <strong>Thông tin người dùng:</strong> Họ tên, địa chỉ email, số điện thoại, vai trò nhân sự (
            <code>OWNER</code>, <code>MANAGER</code>, <code>CASHIER</code>, <code>WAITER</code>, <code>KITCHEN</code>)
            và mật khẩu (được lưu trữ dưới dạng mã hóa băm an toàn).
          </li>
          <li>
            <strong>Thông tin nhà hàng:</strong> Tên nhà hàng, mã nhà hàng, địa chỉ quán, múi giờ và đơn vị tiền tệ.
          </li>
        </ul>

        <h3>2.2. Dữ liệu vận hành nhà hàng</h3>
        <ul>
          <li>
            Danh mục và món ăn, hình ảnh món ăn, sơ đồ bàn và phiên bàn, đơn hàng tại bàn/mang đi, yêu cầu gọi món qua
            mã QR tại bàn, dữ liệu màn hình bếp (KDS), kho nguyên liệu &amp; định lượng món, sổ quỹ thu chi, hóa đơn
            thanh toán, báo cáo doanh thu và nhật ký kiểm toán (audit logs).
          </li>
          <li>
            <strong>Dữ liệu khách gọi món qua QR Menu:</strong> Khách quét mã QR tại bàn chỉ gửi danh sách món chọn và
            ghi chú đơn hàng để nhân viên duyệt; hệ thống không yêu cầu khách hàng đăng ký hay đăng nhập tài khoản.
          </li>
        </ul>

        <h3>2.3. Thông tin tài khoản ngân hàng (VietQR)</h3>
        <div className="legal-callout">
          Chủ quán có thể tự nguyện nhập thông tin tài khoản ngân hàng (tên ngân hàng, số tài khoản, tên chủ tài khoản)
          trong mục Cài đặt <strong>chỉ nhằm mục đích tạo mã VietQR</strong> hiển thị cho khách quét thanh toán hóa đơn.{' '}
          {LEGAL_CONFIG.appName} <strong>không</strong> truy cập tài khoản ngân hàng, <strong>không</strong> giữ tiền hộ
          và <strong>không</strong> thực hiện giao dịch trích nợ tự động.
        </div>

        <h3>2.4. Quyền truy cập trên ứng dụng di động</h3>
        <ul>
          <li>
            <strong>Quyền Camera (<code>CAMERA</code>) và Thư viện ảnh (Photo Library / Media):</strong> Chỉ được sử
            dụng khi người dùng chủ động chụp ảnh hoặc chọn ảnh từ thiết bị để tải lên hình ảnh món ăn trong thực đơn.
            Ứng dụng không chụp ảnh ngầm và không sử dụng quyền này cho bất kỳ mục đích nào khác.
          </li>
        </ul>

        <h3>2.5. Thông tin thiết bị &amp; bảo mật phiên đăng nhập</h3>
        <ul>
          <li>
            Thông tin thiết bị cơ bản trên ứng dụng di động (phiên bản hệ điều hành Android, dòng máy/model, phiên bản
            ứng dụng) cùng thông tin phiên làm việc/địa chỉ IP nhằm quản lý danh sách thiết bị đăng nhập, bảo mật tài
            khoản và phòng chống truy cập trái phép.
          </li>
          <li>
            Cơ chế chống spam và bảo vệ tài khoản khi đăng ký (Cloudflare Turnstile CAPTCHA và mã xác thực email khi
            được kích hoạt).
          </li>
        </ul>
      </section>

      <section className="legal-section" id="muc-dich">
        <h2>3. Mục đích sử dụng &amp; Cam kết</h2>
        <ul>
          <li>Cung cấp, vận hành và đồng bộ dữ liệu thời gian thực (đơn hàng, bếp, thu ngân, báo cáo) của Xây POS.</li>
          <li>Xác thực đăng nhập, phân quyền theo vai trò và quản lý bảo mật phiên thiết bị.</li>
          <li>Hỗ trợ kỹ thuật, xử lý sự cố và thực hiện các nghĩa vụ kế toán, pháp lý theo quy định.</li>
        </ul>
        <div className="legal-callout">
          <strong>Cam kết bảo vệ quyền riêng tư:</strong> {LEGAL_CONFIG.appName} <strong>không bán</strong>,{' '}
          <strong>không cho thuê</strong> dữ liệu cá nhân cho bên thứ ba và <strong>không theo dõi quảng cáo</strong>{' '}
          (no third-party ad tracking).
        </div>
      </section>

      <section className="legal-section" id="chia-se">
        <h2>4. Chia sẻ dữ liệu với bên thứ ba</h2>
        <p>Chúng tôi chỉ chia sẻ dữ liệu trong phạm vi tối thiểu cần thiết cho:</p>
        <ul>
          <li>
            <strong>Hạ tầng kỹ thuật vận hành:</strong> Máy chủ lưu trữ dữ liệu, dịch vụ gửi email xác thực tài khoản và
            Cloudflare Turnstile để chống đăng ký tự động (bot).
          </li>
          <li>
            <strong>Yêu cầu pháp lý:</strong> Khi có yêu cầu hợp pháp từ cơ quan nhà nước có thẩm quyền theo quy định
            pháp luật Việt Nam.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="luu-tru-xoa">
        <h2>5. Lưu trữ, bảo mật &amp; Xóa tài khoản</h2>
        <p>
          Người dùng có thể tự gửi yêu cầu xóa tài khoản bất cứ lúc nào ngay trong ứng dụng di động{' '}
          {LEGAL_CONFIG.appName} hoặc trên trình duyệt tại{' '}
          <Link to="/account-deletion?lang=vi">{LEGAL_CONFIG.domain}/account-deletion</Link>.
        </p>
        <ul>
          <li>
            <strong>Hiệu lực ngay lập tức:</strong> Sau khi xác nhận xóa, tài khoản bị khóa quyền truy cập ngay lập tức
            và đăng xuất khỏi toàn bộ thiết bị.
          </li>
          <li>
            <strong>Thời gian ân hạn {LEGAL_CONFIG.gracePeriodDays} ngày:</strong> Trong vòng{' '}
            {LEGAL_CONFIG.gracePeriodDays} ngày kể từ lúc gửi yêu cầu, bạn có thể đăng nhập lại trên ứng dụng hoặc tại{' '}
            <Link to="/account-deletion?lang=vi">/account-deletion</Link> để hủy yêu cầu và khôi phục tài khoản.
          </li>
          <li>
            <strong>Phạm vi xóa theo vai trò:</strong>
            <ul>
              <li>
                <em>Nhân viên (MANAGER, CASHIER, WAITER, KITCHEN) hoặc chủ quán không phải duy nhất:</em> Chỉ xóa/ẩn
                danh tài khoản cá nhân; dữ liệu vận hành của nhà hàng và tài khoản nhân viên khác không bị ảnh hưởng.
              </li>
              <li>
                <em>Chủ quán duy nhất (OWNER):</em> Yêu cầu xác nhận rõ việc xóa toàn bộ nhà hàng, khóa toàn bộ tài
                khoản nhân viên trực thuộc, chấm dứt gói dịch vụ đang hoạt động và hủy các đơn mua gói đang chờ thanh
                toán.
              </li>
            </ul>
          </li>
          <li>
            <strong>Dữ liệu bị xóa / ẩn danh vĩnh viễn sau {LEGAL_CONFIG.gracePeriodDays} ngày:</strong> Thông tin định
            danh cá nhân (họ tên, email, số điện thoại), thông tin đăng nhập và các phiên làm việc cá nhân.
          </li>
          <li>
            <strong>Dữ liệu được lưu giữ ở dạng ẩn danh theo nghĩa vụ pháp lý:</strong> Hóa đơn, báo cáo doanh thu, sổ
            quỹ, chứng từ kế toán và nhật ký kiểm toán được giữ lại ở dạng đã ẩn danh nhằm tuân thủ quy định pháp luật
            và phục vụ đối soát.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="quyen-lien-he">
        <h2>6. Quyền của bạn &amp; Thông tin liên hệ</h2>
        <p>
          Bạn có quyền truy cập, chỉnh sửa thông tin cá nhân, gửi yêu cầu xóa tài khoản/dữ liệu và thu hồi quyền Camera
          hoặc Thư viện ảnh bất cứ lúc nào trong phần Cài đặt của thiết bị Android.
        </p>
        <p>
          Vui lòng xem thêm <Link to="/terms?lang=vi">Điều khoản sử dụng</Link> để hiểu rõ quyền và trách nhiệm khi dùng
          dịch vụ. Mọi thắc mắc về quyền riêng tư xin liên hệ:
        </p>
        <div className="legal-contact-card">
          <dl>
            <dt>Ứng dụng</dt>
            <dd>{LEGAL_CONFIG.appName}</dd>
            <dt>Đơn vị phát hành</dt>
            <dd>
              {LEGAL_CONFIG.publisherNameVi} ({LEGAL_CONFIG.publisherName})
            </dd>
            <dt>Email hỗ trợ</dt>
            <dd>
              <a href={`mailto:${LEGAL_CONFIG.supportEmail}`}>{LEGAL_CONFIG.supportEmail}</a>
            </dd>
            <dt>Hotline</dt>
            <dd>
              <a href={`tel:${LEGAL_CONFIG.phone}`}>{LEGAL_CONFIG.phoneDisplay}</a> ({LEGAL_CONFIG.phone})
            </dd>
            <dt>Website</dt>
            <dd>
              <a href={LEGAL_CONFIG.domain} target="_blank" rel="noopener noreferrer">
                {LEGAL_CONFIG.domain}
              </a>
            </dd>
          </dl>
        </div>
      </section>
    </LegalLayout>
  )
}

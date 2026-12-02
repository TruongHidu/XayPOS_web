import { Link } from 'react-router-dom'
import { LegalLayout, type LegalTocItem } from '../components/LegalLayout'
import { LEGAL_CONFIG } from '../legalConfig'
import { useLegalLang } from '../useLegalLang'

const TOC_VI: LegalTocItem[] = [
  { id: 'pham-vi', label: '1. Chấp nhận điều khoản & Định nghĩa dịch vụ' },
  { id: 'tai-khoan', label: '2. Tài khoản, phân quyền & Trách nhiệm' },
  { id: 'goi-dich-vu', label: '3. Gói dịch vụ, chốt giá & Thanh toán' },
  { id: 'vietqr', label: '4. Tính năng VietQR thu tiền khách hàng' },
  { id: 'so-huu', label: '5. Quyền sở hữu dữ liệu & Sở hữu trí tuệ' },
  { id: 'cham-dut', label: '6. Chấm dứt sử dụng & Xóa tài khoản' },
  { id: 'trach-nhiem', label: '7. Giới hạn trách nhiệm & Luật áp dụng' },
  { id: 'lien-he', label: '8. Thông tin liên hệ hỗ trợ' },
]

const TOC_EN: LegalTocItem[] = [
  { id: 'acceptance', label: '1. Acceptance & Service Definition' },
  { id: 'accounts', label: '2. Accounts, Roles & Responsibilities' },
  { id: 'subscriptions', label: '3. Subscriptions, Price Lock & Payment' },
  { id: 'vietqr', label: '4. VietQR Customer Payment Feature' },
  { id: 'ownership', label: '5. Data Ownership & Intellectual Property' },
  { id: 'termination', label: '6. Termination & Account Deletion' },
  { id: 'liability', label: '7. Limitation of Liability & Governing Law' },
  { id: 'contact', label: '8. Support Contact Information' },
]

export function TermsOfUsePage() {
  const [lang, setLang] = useLegalLang()

  if (lang === 'en') {
    return (
      <LegalLayout
        badge="Terms of Use"
        title="Terms of Use"
        documentTitle={`Terms of Use — ${LEGAL_CONFIG.appName}`}
        summary={`These Terms of Use govern your access to and use of the ${LEGAL_CONFIG.appName} restaurant POS platform across our Android application and web application (${LEGAL_CONFIG.domain}).`}
        toc={TOC_EN}
        lang={lang}
        onLangChange={setLang}
      >
        <section className="legal-section" id="acceptance">
          <h2>1. Acceptance &amp; Service Definition</h2>
          <p>
            By creating an account or using <strong>{LEGAL_CONFIG.appName}</strong> (operated by{' '}
            <strong>{LEGAL_CONFIG.publisherName}</strong>), you agree to be bound by these Terms of Use and our{' '}
            <Link to="/privacy-policy?lang=en">Privacy Policy</Link>.
          </p>
          <p>
            {LEGAL_CONFIG.appName} is a Software-as-a-Service (SaaS) POS platform for restaurants and food-service
            businesses, providing dine-in and takeaway ordering, table QR Menu ordering, Kitchen Display System (KDS),
            inventory &amp; recipe management, cashbook tracking, cashier checkout with 80mm receipt printing, and
            business reporting.
          </p>
        </section>

        <section className="legal-section" id="accounts">
          <h2>2. Accounts, Roles &amp; Responsibilities</h2>
          <ul>
            <li>
              <strong>Role-based access:</strong> Restaurant owners (<code>OWNER</code>) are responsible for creating
              and managing staff accounts (<code>MANAGER</code>, <code>CASHIER</code>, <code>WAITER</code>,{' '}
              <code>KITCHEN</code>) within the staff limits of their active subscription package.
            </li>
            <li>
              <strong>Account security:</strong> Each user must keep their login credentials confidential and not share
              accounts improperly. Restaurant owners are responsible for activities performed under their restaurant
              workspace.
            </li>
            <li>
              <strong>Lawful use:</strong> You agree not to use {LEGAL_CONFIG.appName} for unlawful activities,
              unauthorized access attempts, or actions that disrupt system stability.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="subscriptions">
          <h2>3. Subscriptions, Price Lock &amp; Payment</h2>
          <ul>
            <li>
              <strong>Package selection &amp; price lock:</strong> Subscription pricing is locked once you confirm a
              purchase order and remains valid for <strong>{LEGAL_CONFIG.priceLockMinutes} minutes</strong>.
            </li>
            <li>
              <strong>Payment via VietQR transfer:</strong> Package purchases are paid by bank transfer using the VietQR
              code displayed on the purchase screen. You must keep the exact transfer reference memo so our system or
              administrator can verify and activate the subscription.
            </li>
            <li>
              <strong>Expiration &amp; renewal:</strong> When a subscription expires, access to operational POS features
              may be restricted until the owner renews or activates a new package.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="vietqr">
          <h2>4. VietQR Customer Payment Feature</h2>
          <div className="legal-callout">
            {LEGAL_CONFIG.appName} provides a convenience tool that generates VietQR codes from the bank account details
            entered by the restaurant owner in Settings. <strong>{LEGAL_CONFIG.appName} is not a payment gateway</strong>{' '}
            and does not hold or settle customer funds.
          </div>
          <ul>
            <li>
              The restaurant owner is solely responsible for the accuracy of the bank account number, bank code, and
              account holder name configured in the system.
            </li>
            <li>
              Cashiers and restaurant staff must verify actual incoming funds in the restaurant&apos;s bank account
              before marking an order as paid.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="ownership">
          <h2>5. Data Ownership &amp; Intellectual Property</h2>
          <ul>
            <li>
              <strong>Your business data:</strong> All restaurant operational records (menus, orders, invoices, reports,
              inventory, and cashbook entries) belong to the respective restaurant.
            </li>
            <li>
              <strong>Platform IP:</strong> The {LEGAL_CONFIG.appName} brand, software code, UI design, and
              documentation remain the exclusive intellectual property of {LEGAL_CONFIG.publisherName}.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="termination">
          <h2>6. Termination &amp; Account Deletion</h2>
          <p>
            You may request to delete your account at any time inside the mobile app or at{' '}
            <Link to="/account-deletion?lang=en">{LEGAL_CONFIG.domain}/account-deletion</Link>.
          </p>
          <ul>
            <li>
              Confirmed deletion requests immediately lock access across all devices and enter a{' '}
              <strong>{LEGAL_CONFIG.gracePeriodDays}-day grace period</strong>, during which you may sign back in to
              cancel deletion and restore access.
            </li>
            <li>
              When a sole restaurant <code>OWNER</code> confirms deletion of the restaurant, all associated staff
              accounts are locked, active subscriptions are terminated, and pending package purchases are cancelled.
            </li>
            <li>
              After {LEGAL_CONFIG.gracePeriodDays} days, personal identifiers are permanently deleted/anonymized, while
              invoices, accounting records, and audit logs are retained in anonymized form for legal compliance.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="liability">
          <h2>7. Limitation of Liability &amp; Governing Law</h2>
          <ul>
            <li>
              We strive to keep {LEGAL_CONFIG.appName} reliable and secure, and may perform scheduled maintenance or
              updates when necessary.
            </li>
            <li>
              To the maximum extent permitted by law, {LEGAL_CONFIG.publisherName} is not liable for indirect losses
              resulting from local network/printer/device outages or incorrect bank account details entered by the user.
            </li>
            <li>
              These Terms of Use are governed by and construed in accordance with the laws of the Socialist Republic of
              Vietnam.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="contact">
          <h2>8. Support Contact Information</h2>
          <p>If you have questions regarding these Terms of Use or need assistance, please contact us:</p>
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
      badge="Điều khoản sử dụng"
      title="Điều khoản sử dụng"
      documentTitle={`Điều khoản sử dụng — ${LEGAL_CONFIG.appName}`}
      summary={`Điều khoản này quy định quyền và trách nhiệm của bạn khi đăng ký và sử dụng nền tảng quản lý bán hàng ${LEGAL_CONFIG.appName} trên ứng dụng di động Android và nền tảng Web (${LEGAL_CONFIG.domain}).`}
      toc={TOC_VI}
      lang={lang}
      onLangChange={setLang}
    >
      <section className="legal-section" id="pham-vi">
        <h2>1. Chấp nhận điều khoản &amp; Định nghĩa dịch vụ</h2>
        <p>
          Khi tạo tài khoản hoặc sử dụng <strong>{LEGAL_CONFIG.appName}</strong> (do{' '}
          <strong>{LEGAL_CONFIG.publisherNameVi}</strong> — {LEGAL_CONFIG.publisherName} phát hành), bạn xác nhận đã đọc,
          hiểu và đồng ý tuân thủ Điều khoản sử dụng này cùng{' '}
          <Link to="/privacy-policy?lang=vi">Chính sách quyền riêng tư</Link> của chúng tôi.
        </p>
        <p>
          {LEGAL_CONFIG.appName} là nền tảng phần mềm quản lý bán hàng POS SaaS dành cho nhà hàng, quán ăn, quán cà phê,
          cung cấp các chức năng: gọi món tại bàn và mang đi, khách tự gọi món qua QR Menu tại bàn, màn hình bếp (KDS),
          quản lý kho &amp; định lượng, sổ quỹ thu chi, thu ngân &amp; in bill khổ 80mm và báo cáo doanh thu.
        </p>
      </section>

      <section className="legal-section" id="tai-khoan">
        <h2>2. Tài khoản, phân quyền &amp; Trách nhiệm người dùng</h2>
        <ul>
          <li>
            <strong>Quản lý phân quyền nhân sự:</strong> Chủ quán (<code>OWNER</code>) chịu trách nhiệm tạo và quản lý
            tài khoản nhân viên (<code>MANAGER</code>, <code>CASHIER</code>, <code>WAITER</code>, <code>KITCHEN</code>)
            trong giới hạn số lượng nhân viên của gói dịch vụ đang sử dụng.
          </li>
          <li>
            <strong>Bảo mật thông tin đăng nhập:</strong> Mỗi người dùng có trách nhiệm bảo mật mật khẩu, không chia sẻ
            tài khoản trái phép. Chủ quán chịu trách nhiệm đối với mọi hoạt động phát sinh trong không gian nhà hàng của
            mình.
          </li>
          <li>
            <strong>Sử dụng hợp pháp:</strong> Không sử dụng hệ thống cho mục đích vi phạm pháp luật, gian lận, tấn công
            hoặc gây gián đoạn hoạt động của nền tảng.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="goi-dich-vu">
        <h2>3. Gói dịch vụ (Subscription), chốt giá &amp; Thanh toán</h2>
        <ul>
          <li>
            <strong>Chốt giá gói:</strong> Khi bạn xác nhận đơn mua gói dịch vụ, mức giá được chốt tại thời điểm tạo đơn
            và có hiệu lực trong vòng <strong>{LEGAL_CONFIG.priceLockMinutes} phút</strong>.
          </li>
          <li>
            <strong>Thanh toán chuyển khoản VietQR:</strong> Bạn thanh toán bằng cách chuyển khoản theo mã VietQR hiển
            thị trên đơn mua và giữ nguyên nội dung chuyển khoản để hệ thống/quản trị viên đối soát và kích hoạt gói.
          </li>
          <li>
            <strong>Hết hạn gói dịch vụ:</strong> Khi gói dịch vụ hết hạn, quyền truy cập các chức năng vận hành có thể
            bị tạm hạn chế cho đến khi chủ quán gia hạn hoặc kích hoạt gói mới.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="vietqr">
        <h2>4. Tính năng VietQR thu tiền khách hàng</h2>
        <div className="legal-callout">
          {LEGAL_CONFIG.appName} cung cấp công cụ tạo mã VietQR dựa trên thông tin tài khoản ngân hàng do chủ quán tự
          khai báo trong mục Cài đặt. <strong>{LEGAL_CONFIG.appName} không phải là đơn vị trung gian thanh toán</strong>{' '}
          và không giữ tiền hộ cho các giao dịch giữa quán và khách hàng.
        </div>
        <ul>
          <li>
            Chủ quán tự chịu trách nhiệm về tính chính xác của số tài khoản, tên ngân hàng và tên chủ tài khoản đã nhập
            vào hệ thống.
          </li>
          <li>
            Thu ngân và nhân viên nhà hàng có trách nhiệm kiểm tra tiền về thực tế trên tài khoản ngân hàng của quán
            trước khi xác nhận hoàn tất thanh toán đơn hàng.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="so-huu">
        <h2>5. Quyền sở hữu dữ liệu &amp; Sở hữu trí tuệ</h2>
        <ul>
          <li>
            <strong>Dữ liệu kinh doanh của nhà hàng:</strong> Toàn bộ dữ liệu thực đơn, đơn hàng, hóa đơn, sổ quỹ, kho
            và báo cáo doanh thu thuộc quyền sở hữu của nhà hàng sử dụng dịch vụ.
          </li>
          <li>
            <strong>Quyền sở hữu trí tuệ của Xây POS:</strong> Thương hiệu {LEGAL_CONFIG.appName}, mã nguồn, giao diện
            và tài liệu hệ thống thuộc quyền sở hữu của {LEGAL_CONFIG.publisherNameVi}.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="cham-dut">
        <h2>6. Chấm dứt sử dụng &amp; Xóa tài khoản</h2>
        <p>
          Bạn có quyền ngừng sử dụng và yêu cầu xóa tài khoản bất cứ lúc nào ngay trong ứng dụng di động hoặc tại{' '}
          <Link to="/account-deletion?lang=vi">{LEGAL_CONFIG.domain}/account-deletion</Link>.
        </p>
        <ul>
          <li>
            Yêu cầu xóa sau khi xác nhận sẽ khóa quyền truy cập ngay lập tức trên mọi thiết bị và áp dụng{' '}
            <strong>thời gian ân hạn {LEGAL_CONFIG.gracePeriodDays} ngày</strong> để bạn có thể đăng nhập lại nếu muốn
            hủy yêu cầu và khôi phục tài khoản.
          </li>
          <li>
            Khi chủ quán duy nhất (<code>OWNER</code>) xác nhận xóa nhà hàng, toàn bộ tài khoản nhân viên liên quan sẽ
            bị khóa, gói dịch vụ đang hoạt động sẽ chấm dứt và các đơn mua gói chờ thanh toán sẽ bị hủy.
          </li>
          <li>
            Sau {LEGAL_CONFIG.gracePeriodDays} ngày, dữ liệu định danh cá nhân được xóa/ẩn danh vĩnh viễn; dữ liệu hóa
            đơn, sổ quỹ, báo cáo kế toán và nhật ký kiểm toán được lưu giữ ở dạng ẩn danh theo quy định pháp luật.
          </li>
        </ul>
      </section>

      <section className="legal-section" id="trach-nhiem">
        <h2>7. Giới hạn trách nhiệm, bảo trì &amp; Luật áp dụng</h2>
        <ul>
          <li>
            Chúng tôi nỗ lực duy trì hệ thống vận hành ổn định, an toàn và có thể thực hiện bảo trì, nâng cấp định kỳ
            khi cần thiết.
          </li>
          <li>
            Trong phạm vi pháp luật cho phép, {LEGAL_CONFIG.publisherNameVi} không chịu trách nhiệm đối với các thiệt
            hại gián tiếp phát sinh từ sự cố đường truyền mạng, thiết bị/máy in cục bộ hoặc việc người dùng nhập sai
            thông tin tài khoản ngân hàng.
          </li>
          <li>Điều khoản sử dụng này được điều chỉnh và giải thích theo pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.</li>
        </ul>
      </section>

      <section className="legal-section" id="lien-he">
        <h2>8. Thông tin liên hệ hỗ trợ</h2>
        <p>Nếu bạn có câu hỏi về Điều khoản sử dụng hoặc cần hỗ trợ vận hành, vui lòng liên hệ:</p>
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

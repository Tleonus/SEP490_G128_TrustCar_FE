import PrintPortal from '../cpo-certificates/components/PrintPortal'
import { formatPrice } from '../../utils/format'
import { formatVisit } from '../sell-car/visitTime'
import '../sell-car/contractPrint.css'
import './purchasePrint.css'

/**
 * Phiếu chính sách cọc để khách đọc và ký tại showroom. Nội dung đúng bản khách đọc trên web.
 * Không ghi số giấy tờ tùy thân. Mã bản để đối chiếu ảnh phiếu với chính sách đang áp dụng.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F20
 */
export default function PolicySlipPrint({ request, onDone }) {
  const { policy, customer } = request
  const facts = [
    ['Mã đơn mua', request.code], ['Khách hàng', customer?.fullName], ['Số điện thoại', request.contactPhone],
    ['Xe', `${policy.car.title} (${policy.car.vehicleCode})`], ['Giá niêm yết', formatPrice(policy.listedPriceVnd)],
    ['Giờ hẹn xem xe', formatVisit(policy.visitAt)], ['Trả cọc rồi thì giữ xe đến', formatVisit(policy.paidHoldUntil)],
    ['Tiền cọc nhận từ', `${formatPrice(policy.minAmountVnd)} đến ${formatPrice(policy.maxAmountVnd)}`],
  ].filter(([, value]) => value)
  return (
    <PrintPortal onDone={onDone}>
      <article className="contract-paper purchase-paper">
        <header>
          <p><strong>{policy.showroom.name}</strong></p>
          <p>{policy.showroom.address}</p>
          <p>Điện thoại: {policy.showroom.phone}</p>
          <h1>PHIẾU CHÍNH SÁCH ĐẶT CỌC GIỮ XE</h1>
        </header>
        <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <section className="contract-clause">
          <h2>Điều khoản</h2>
          {policy.terms.map((term, index) => <p key={term}>{index + 1}. {term}</p>)}
        </section>
        <section className="contract-clause">
          <h2>Hoàn cọc và mất cọc</h2>
          {policy.cases.map(({ code, situation, result }) => <p key={code}>{situation}: <strong>{result}</strong></p>)}
        </section>
        <p className="contract-line contract-clause">Số tiền khách đặt cọc: <span className="contract-blank" /> đồng</p>
        <p className="contract-clause">Tôi đã đọc và đồng ý với chính sách đặt cọc trên. Mã bản: {policy.version.slice(0, 12)}</p>
        <footer>
          <div><strong>KHÁCH HÀNG</strong><span>(Ký, ghi rõ họ tên)</span></div>
          <div><strong>NHÂN VIÊN SHOWROOM</strong><span>(Ký, ghi rõ họ tên)</span></div>
        </footer>
      </article>
    </PrintPortal>
  )
}

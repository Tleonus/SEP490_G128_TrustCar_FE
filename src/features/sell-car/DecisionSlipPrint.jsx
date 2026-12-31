import PrintPortal from '../cpo-certificates/components/PrintPortal'
import { formatMileage, formatPrice } from '../../utils/format'
import { vehicleFacts, vehicleTitle } from './sellRequestRules'
import { formatDate, formatVisit } from './visitTime'
import './contractPrint.css'

const ANSWERS = [
  ['Bán xe cho showroom theo giá trên', 'Việc mua bán chỉ chắc chắn sau khi Manager của showroom duyệt.'],
  ['Không bán, muốn ký gửi xe', 'Hai bên làm hợp đồng ký gửi riêng.'],
  ['Không bán, nhận lại xe', 'Hồ sơ kết thúc.'],
]

/**
 * Phiếu giấy để khách tự đánh dấu và ký. Không ghi số giấy tờ tùy thân.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F133
 */
export default function DecisionSlipPrint({ slip: { request, showroom }, onDone }) {
  const { code, vehicle, customerName, offers } = request
  const offer = offers.at(-1)
  const facts = [
    ['Mã hồ sơ', code], ['Xe', [vehicleTitle(vehicle), vehicleFacts({ variant: vehicle.variant, year: vehicle.year })].filter(Boolean).join(', ')],
    ['Số km khi kiểm tra', formatMileage(offer.mileage)], ['Giá showroom mua', formatPrice(offer.priceVnd)],
    ['Giá gửi lúc', `${formatVisit(offer.offeredAt)} (lần ${offer.version})`],
    ...(offer.validUntil ? [['Giá giữ đến hết', formatDate(offer.validUntil)]] : []),
  ]
  // Giá hết hạn thì không bán theo giá đó được nữa, nên phiếu không có ô bán.
  const answers = offer.expired ? ANSWERS.slice(1) : ANSWERS
  return (
    <PrintPortal onDone={onDone}>
      <article className="contract-paper decision-slip">
        <header>
          {showroom?.showroomName && <p><strong>{showroom.showroomName}</strong></p>}
          {showroom?.address && <p>{showroom.address}</p>}
          <h1>PHIẾU TRẢ LỜI GIÁ MUA XE</h1>
        </header>
        <dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <section className="contract-clause">
          <h2>Tôi đã xem kết quả kiểm tra xe và chọn (đánh dấu một ô):</h2>
          {answers.map(([label, note]) => (
            <p className="decision-slip-answer" key={label}><span className="decision-slip-box" /><span><strong>{label}.</strong> {note}</span></p>
          ))}
        </section>
        <p className="contract-clause">Giá trên áp dụng khi tình trạng xe không đổi so với lúc kiểm tra.</p>
        <p className="contract-line contract-clause">Ngày trả lời: <span className="contract-blank" /></p>
        <footer>
          <div><strong>KHÁCH HÀNG</strong><span>(Ký, ghi rõ họ tên)</span>{customerName && <span className="decision-slip-name">{customerName}</span>}</div>
          <div><strong>NHÂN VIÊN SHOWROOM</strong><span>(Ký, ghi rõ họ tên)</span></div>
        </footer>
      </article>
    </PrintPortal>
  )
}

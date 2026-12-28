import PrintPortal from '../cpo-certificates/components/PrintPortal'
import { formatMileage, formatPrice } from '../../utils/format'
import { AT_SHOWROOM } from './contractRules'
import './contractPrint.css'

/** Chỗ trống để viết tay. */
const Blank = ({ size = 'm' }) => <span className={`contract-blank contract-blank-${size}`} />

function Clause({ number, title, children }) {
  return <section className="contract-clause"><h2>Điều {number}. {title}</h2>{children}</section>
}

function Party({ title, children }) {
  return <section className="contract-party"><h2>{title}</h2>{children}</section>
}

function Signature({ title }) {
  return <div><strong>{title}</strong><span>(Ký, ghi rõ họ tên)</span></div>
}

/**
 * Nội dung theo mẫu ở mục 5 của Spec backend. Sửa câu chữ hợp đồng tại đây, sau khi mẫu được duyệt.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F49
 */
export function ContractPaper({ contract }) {
  const { code, version, terms, showroom } = contract
  const vehicle = [
    ['Hãng xe', terms.make], ['Dòng xe', terms.model], ...(terms.variant ? [['Phiên bản', terms.variant]] : []), ['Năm sản xuất', terms.year],
    ['Màu xe', terms.color], ['Biển số', terms.plate], ['Số khung', terms.vin], ['Số máy', terms.engineNumber], ['Số km', formatMileage(terms.mileage)],
  ]
  return (
    <article className="contract-paper">
      <header>
        <p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>
        <p><strong>Độc lập - Tự do - Hạnh phúc</strong></p>
        <h1>HỢP ĐỒNG KÝ GỬI BÁN XE Ô TÔ</h1>
        <p>Số: {code}-{version}</p>
      </header>
      <p>Căn cứ Bộ luật Dân sự số 91/2015/QH13 và nhu cầu của hai bên.</p>
      <p>Hôm nay, ngày <Blank size="s" /> tháng <Blank size="s" /> năm <Blank size="s" />, chúng tôi gồm:</p>
      <Party title="BÊN KÝ GỬI (Bên A)">
        <p>Họ và tên: <strong>{terms.ownerName}</strong></p>
        <p>Điện thoại: {terms.ownerPhone}</p>
        <p className="contract-line">Số CCCD: <Blank /> Cấp ngày: <Blank /></p>
        <p className="contract-line">Địa chỉ: <Blank /></p>
      </Party>
      <Party title="BÊN NHẬN KÝ GỬI (Bên B)">
        <p>Tên showroom: <strong>{showroom.name}</strong></p>
        <p>Địa chỉ: {showroom.address}</p>
        <p>Điện thoại: {showroom.phone}</p>
        <p className="contract-line">Người đại diện: <Blank /> Chức vụ: <Blank /></p>
      </Party>
      <p>Hai bên thống nhất ký hợp đồng với các điều khoản sau:</p>
      <Clause number={1} title="Xe ký gửi">
        <dl>{vehicle.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p>Tình trạng xe theo kết quả thẩm định của hồ sơ {code}.</p>
      </Clause>
      <Clause number={2} title="Giá và phí">
        <p>Bên B bán xe với giá không thấp hơn <strong>{formatPrice(terms.minPriceVnd)}</strong>. Phí ký gửi là <strong>{formatPrice(terms.feeVnd)}</strong>.</p>
        <p>Khi ký, Bên A nộp <strong>{formatPrice(terms.payableVnd)}</strong>; khoản này được trừ vào phí ký gửi.</p>
      </Clause>
      <Clause number={3} title="Thời hạn và nơi để xe">
        <p>Thời hạn ký gửi là <strong>{terms.durationDays} ngày</strong> kể từ ngày ký.</p>
        <p>{terms.location === AT_SHOWROOM
          ? 'Xe để tại showroom của Bên B. Hai bên lập biên bản nhận xe khi bàn giao.' : 'Xe do Bên A giữ trong thời gian ký gửi.'}</p>
      </Clause>
      <Clause number={4} title="Cam kết của Bên A">
        <p>Xe thuộc quyền sở hữu hợp pháp của Bên A, không có tranh chấp, không cầm cố; số khung, số máy khớp giấy đăng ký.</p>
        <p>Bên A chịu trách nhiệm về các vi phạm giao thông phát sinh trước ngày ký và vẫn là chủ sở hữu xe cho tới khi xe được bán.</p>
      </Clause>
      <Clause number={5} title="Trách nhiệm của Bên B">
        <p>Giữ gìn xe khi xe để tại showroom và giới thiệu xe đúng tình trạng.</p>
        <p>Không bán dưới giá tối thiểu khi Bên A chưa đồng ý, và báo cho Bên A khi có người mua.</p>
      </Clause>
      <Clause number={6} title="Thỏa thuận bổ sung">
        <p className="contract-extra">{terms.extraTerms || 'Không có.'}</p>
        <p>Thay đổi hợp đồng phải bằng văn bản. Tranh chấp được ưu tiên thương lượng; nếu không được thì đưa ra tòa án có thẩm quyền.</p>
        <p>Hợp đồng lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.</p>
      </Clause>
      <footer><Signature title="BÊN A" /><Signature title="BÊN B" /></footer>
    </article>
  )
}

export default function ContractPrint({ contract, onDone }) {
  return <PrintPortal onDone={onDone}><ContractPaper contract={contract} /></PrintPortal>
}

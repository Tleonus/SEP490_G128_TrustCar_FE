import PrintPortal from '../cpo-certificates/components/PrintPortal'
import { handoverText, receivedParts } from './handoverRules'
import './contractPrint.css'

const Blank = () => <span className="contract-blank" />

function Signature({ title }) {
  return <div><strong>{title}</strong><span>(Ký, ghi rõ họ tên)</span></div>
}

/**
 * Nội dung theo mẫu biên bản trong Spec backend. Sửa câu chữ tại đây, sau khi mẫu được duyệt.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F62
 */
export function HandoverPaper({ handover }) {
  const { code, version, contractVersion, content, car, owner, showroom } = handover
  const text = (name) => handoverText(name, content[name])
  const { date, time } = receivedParts(content.receivedAt)
  const vehicle = [
    car.make, car.model, car.variant, `năm ${car.year}`, `màu ${car.color}`, `biển số ${content.plate}`, `số khung ${content.vin}`, `số máy ${content.engineNumber}`,
  ].filter(Boolean).join(', ')
  return (
    <article className="contract-paper">
      <header>
        <p><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>
        <p><strong>Độc lập - Tự do - Hạnh phúc</strong></p>
        <h1>BIÊN BẢN NHẬN XE KÝ GỬI</h1>
        <p>Số: {code}-BB{version}</p>
        <p>Theo hợp đồng ký gửi số {code}-{contractVersion}</p>
      </header>
      <p>Lúc {time}, ngày {date}, tại {showroom.address}, hai bên gồm:</p>
      <section className="contract-party">
        <h2>BÊN GIAO (Bên A)</h2>
        <p>Họ và tên: <strong>{owner.name}</strong></p>
        <p>Điện thoại: {owner.phone}</p>
        <p className="contract-line">Số CCCD: <Blank /></p>
      </section>
      <section className="contract-party">
        <h2>BÊN NHẬN (Bên B)</h2>
        <p>Tên showroom: <strong>{showroom.name}</strong></p>
        <p>Điện thoại: {showroom.phone}</p>
        <p className="contract-line">Người nhận: <Blank /> Chức vụ: <Blank /></p>
      </section>
      <section className="contract-clause">
        <h2>1. Xe bàn giao</h2>
        <p>{vehicle}.</p>
        <p>Số km khi nhận: <strong>{text('mileage')}</strong>. Mức nhiên liệu hoặc pin: <strong>{text('fuel')}</strong>.</p>
      </section>
      <section className="contract-clause">
        <h2>2. Chìa khóa và giấy tờ</h2>
        <p><strong>{content.keyCount}</strong> chìa khóa. Giấy đăng ký xe: <strong>{text('registrationPaper')}</strong>. Giấy đăng kiểm: <strong>{text('inspectionPaper')}</strong>. Bảo hiểm: <strong>{text('insurancePaper')}</strong>.</p>
      </section>
      <section className="contract-clause">
        <h2>3. Tình trạng xe</h2>
        <p className="contract-extra">{content.condition}</p>
        <p className="contract-extra">Phụ kiện, đồ kèm theo: {text('accessories')}</p>
      </section>
      <section className="contract-clause">
        <h2>4. Cam kết</h2>
        <p>Từ thời điểm nhận, Bên B giữ gìn xe theo hợp đồng. Bên A vẫn là chủ sở hữu xe.</p>
        <p>Biên bản lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.</p>
      </section>
      <footer><Signature title="BÊN GIAO" /><Signature title="BÊN NHẬN" /></footer>
    </article>
  )
}

export default function HandoverPrint({ handover, onDone }) {
  return <PrintPortal onDone={onDone}><HandoverPaper handover={handover} /></PrintPortal>
}

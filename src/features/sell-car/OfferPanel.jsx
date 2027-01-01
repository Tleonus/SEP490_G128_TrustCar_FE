import { useState } from 'react'
import { Alert, Button, Input, Modal } from 'antd'
import { Link } from 'react-router-dom'
import { formatMileage, formatPrice } from '../../utils/format'
import DecisionProof from './DecisionProof'
import { isShowroomAnswer } from './decisionRules'
import { InspectionResults } from './InspectionItem'
import PriceComparison from './PriceComparison'
import ScoreSummary from './ScoreSummary'
import { choiceLabel, OFFER_CHOICES } from './inspectionRules'
import { Field, Timestamp } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import { MAX_TEXT_LENGTH } from './sellRequestRules'
import { formatDate } from './visitTime'
import styles from './SellCar.module.css'
import live from './LiveSellCar.module.css'

/**
 * Hỏi xác nhận trước khi gửi câu trả lời; chỉ cách "nhận lại xe" hỏi thêm lý do, không bắt buộc.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F41
 */
export function DecisionModal({ choice, priceVnd, busy, error, onCancel, onConfirm }) {
  const [reason, setReason] = useState('')
  const { title, text, label } = OFFER_CHOICES.find(({ value }) => value === choice)
  const declining = choice === 'DECLINE'
  return (
    <Modal open title={title} okText={label} cancelText="Xem lại" okButtonProps={{ danger: declining }} cancelButtonProps={{ disabled: busy }}
      confirmLoading={busy} onCancel={onCancel} onOk={() => onConfirm(reason.trim() || null)}>
      <div className={styles.stack}>
        <p>Giá mua: <strong>{formatPrice(priceVnd)}</strong>. {text}</p>
        {declining && <Field id="decline-reason" label="Lý do (không bắt buộc)">
          <Input.TextArea id="decline-reason" rows={3} maxLength={MAX_TEXT_LENGTH} value={reason} disabled={busy}
            onChange={(event) => setReason(event.target.value)} />
        </Field>}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F131 */
function PriceHold({ offer }) {
  if (!offer.validUntil) return null
  if (offer.expired) return <Alert showIcon type="warning" title={`Giá này đã hết hạn giữ sau ngày ${formatDate(offer.validUntil)}`}
    description={<>Nếu vẫn muốn bán, hãy <Link to="/lien-he">liên hệ showroom</Link> để nhận giá mới.</>} />
  return <p>Giá được giữ đến hết <strong>{formatDate(offer.validUntil)}</strong> khi tình trạng xe không đổi. Bạn trả lời ngay tại showroom, hoặc trả lời ở đây.</p>
}

/**
 * Câu trả lời do nhân viên ghi thì hiện kèm ảnh phiếu, không bắt khách bấm xác nhận.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F132
 */
function Answer({ requestId, decision }) {
  if (!isShowroomAnswer(decision)) return <p className={live.decision}>Bạn đã chọn <strong>{choiceLabel(decision.choice)}</strong> lúc <Timestamp value={decision.at} />.</p>
  return (
    <div className={live.decision}>
      <p>Bạn đã chọn <strong>{choiceLabel(decision.choice)}</strong> trên phiếu ký tại showroom. Nhân viên ghi lúc <Timestamp value={decision.at} />.</p>
      <DecisionProof requestId={requestId} slipIds={decision.slipIds} read={customerSellRequestApi.readDecisionSlip} />
      <p>Bạn không cần xác nhận thêm. Nếu ghi sai, hãy <Link to="/lien-he">báo showroom</Link> để được hủy và trả lời lại.</p>
    </div>
  )
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F40
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F131
 */
export default function OfferPanel({ request, canDecide, disabled, onChoose }) {
  const { offer, decision } = request
  const choices = OFFER_CHOICES.filter(({ value }) => value !== 'SELL' || !offer.expired)
  return (
    <section className={live.estimate} aria-labelledby="sell-request-offer-title">
      <div className={live.estimateHeading}>
        <h2 id="sell-request-offer-title">Kết quả tại showroom và giá mua</h2>
        <p>{offer.notice} Gửi lúc <Timestamp value={offer.offeredAt} />{offer.version > 1 && `, cập nhật lần ${offer.version - 1}`}.</p>
      </div>
      <div className={live.estimateBody}>
        <PriceComparison desiredPriceVnd={request.desiredPriceVnd} quote={offer} showroomLabel="Giá showroom mua" />
        <ScoreSummary items={offer.items} />
        {decision && <Answer requestId={request.id} decision={decision} />}
        {canDecide && <PriceHold offer={offer} />}
        {canDecide && <div className={live.estimateActions}>
          {choices.toReversed().map(({ value, label }) => (
            <Button key={value} size="large" type={value === 'SELL' ? 'primary' : 'default'} disabled={disabled} onClick={() => onChoose(value)}>{label}</Button>
          ))}
        </div>}
        {offer.note && <div><h3 className={live.panelTitle}>Ghi chú của showroom</h3><p className={live.note}>{offer.note}</p></div>}
        <div>
          <h3 className={live.panelTitle}>Kết quả kiểm tra tại showroom</h3>
          <p>Số km trên đồng hồ: {formatMileage(offer.mileage)}</p>
          <InspectionResults items={offer.items} photos={offer.photos} requestId={request.id} read={customerSellRequestApi.readInspectionPhoto} />
        </div>
      </div>
    </section>
  )
}

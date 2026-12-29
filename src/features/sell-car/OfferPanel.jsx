import { useState } from 'react'
import { Alert, Button, Input, Modal } from 'antd'
import { formatMileage, formatPrice } from '../../utils/format'
import { InspectionResults } from './InspectionItem'
import PriceComparison from './PriceComparison'
import ScoreSummary from './ScoreSummary'
import { choiceLabel, OFFER_CHOICES } from './inspectionRules'
import { Field, Timestamp } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import { MAX_TEXT_LENGTH } from './sellRequestRules'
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

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F40 */
export default function OfferPanel({ request, canDecide, disabled, onChoose }) {
  const { offer, decision } = request
  return (
    <section className={live.estimate} aria-labelledby="sell-request-offer-title">
      <div className={live.estimateHeading}>
        <h2 id="sell-request-offer-title">Kết quả tại showroom và giá mua</h2>
        <p>{offer.notice} Gửi lúc <Timestamp value={offer.offeredAt} />{offer.version > 1 && `, cập nhật lần ${offer.version - 1}`}.</p>
      </div>
      <div className={live.estimateBody}>
        <PriceComparison desiredPriceVnd={request.desiredPriceVnd} quote={offer} showroomLabel="Giá showroom mua" />
        <ScoreSummary items={offer.items} />
        {decision && <p className={live.decision}>Bạn đã chọn <strong>{choiceLabel(decision.choice)}</strong> lúc <Timestamp value={decision.at} />.</p>}
        {canDecide && <div className={live.estimateActions}>
          {OFFER_CHOICES.toReversed().map(({ value, label }) => (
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

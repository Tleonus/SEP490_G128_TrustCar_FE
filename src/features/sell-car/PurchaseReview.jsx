import { useState } from 'react'
import { Alert, Button, Modal } from 'antd'
import { AuditOutlined, SendOutlined } from '@ant-design/icons'
import { formatMileage, formatPrice } from '../../utils/format'
import DecisionProof from './DecisionProof'
import { isShowroomAnswer, ownWork, staffChoice } from './decisionRules'
import { InspectionResults } from './InspectionItem'
import { Section, Timestamp } from './SellCarCommon'
import { decisionApi, staffSellRequestApi } from './sellRequestApi'
import { isConcern, scoreText, verdictOf } from './scoreRules'
import ScoreSummary from './ScoreSummary'
import { formatRange, quotePrice } from './sellRequestRules'
import { formatDate } from './visitTime'
import styles from './Inspection.module.css'
import shared from './SellCar.module.css'

const TITLES = {
  OFFERED: 'Giá mua đã gửi khách', SALE_AGREED: 'Gửi Manager duyệt mua', PURCHASE_REVIEW: 'Duyệt mua xe', PURCHASE_APPROVED: 'Đã duyệt mua xe',
}

function Facts({ request, offer }) {
  const { quotes, suggestion, desiredPriceVnd, vehicle, decision, purchase } = request
  const quote = quotes.at(-1)
  const facts = [
    ['Giá mua', <strong key="price">{formatPrice(offer.priceVnd)}</strong>],
    ['Giá tham khảo lần 1', quote ? quotePrice(quote) : 'Không có'],
    ...(quote?.averageScore == null ? [] : [['Điểm trung bình lần 1', `${scoreText(quote.averageScore)}/10`]]),
    ['Giá gợi ý của hệ thống', suggestion ? formatRange(suggestion.range) : 'Không có'],
    ['Giá khách mong muốn', desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(desiredPriceVnd)],
    ['Số km', `${formatMileage(offer.mileage)}, khách khai ${vehicle.mileage == null ? 'thiếu' : formatMileage(vehicle.mileage)}`],
    ['Người lập giá', <>{offer.offeredBy?.name || 'Chưa có tên'}, lần {offer.version}, <Timestamp value={offer.offeredAt} /></>],
    ...(offer.validUntil && !decision ? [['Giữ giá đến hết', <>{formatDate(offer.validUntil)}{offer.expired && ', đã hết hạn'}</>]] : []),
    ...(decision ? [['Khách trả lời', <>{staffChoice(decision.choice)?.label ?? 'Đã trả lời'}, <Timestamp value={decision.at} /></>]] : []),
    ...(decision ? [['Nơi trả lời', isShowroomAnswer(decision) ? `Ký phiếu tại showroom, ${decision.recordedBy?.name || 'nhân viên'} ghi` : 'Khách tự bấm trên web']] : []),
    ...(purchase?.status === 'APPROVED' ? [['Người duyệt mua', <>{purchase.decidedBy?.name || 'Chưa có tên'}, <Timestamp value={purchase.decidedAt} /></>]] : []),
  ]
  return <dl className={shared.definitionGrid}>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}

/** Chỉ các mục cần chú ý của cả hai lần; danh sách đủ nằm sau nút xem thêm. */
function Concerns({ quote, offer }) {
  const first = (quote?.checklist ?? []).filter(isConcern)
  const second = offer.items.filter(isConcern)
  return (
    <div className={styles.concerns}>
      <div>
        <h3>Lần 1, bộ phận cần chú ý</h3>
        {first.length ? <ul>{first.map((item) => <li key={item.id}><strong>{item.label}</strong>: {verdictOf(item).label}{item.note && `. ${item.note}`}</li>)}</ul> : <p>Không có.</p>}
      </div>
      <div>
        <h3>Lần 2, bộ phận cần chú ý</h3>
        {second.length ? <ul>{second.map((item) => <li key={item.id}><strong>{item.label}</strong>: {verdictOf(item).label}{item.note && `. ${item.note}`}</li>)}</ul> : <p>Không có.</p>}
      </div>
    </div>
  )
}

function FullResults({ request, items }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <Button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn kết quả lần 2' : `Xem đủ ${items.length} mục và ảnh lần 2`}</Button>
      {open && <InspectionResults items={items} photos={request.inspection.photos} requestId={request.id} read={staffSellRequestApi.readInspectionPhoto} />}
    </div>
  )
}

/** Xe trả lại trước khi có giá mua, hoặc người xem không phải người thẩm định. */
function DraftResults({ request }) {
  const { items, draft } = request.inspection
  const results = new Map(draft.items.map((item) => [item.id, item]))
  return (
    <Section title="Kết quả thẩm định lần 2" icon={<AuditOutlined />} description={draft.mileage == null ? undefined : formatMileage(draft.mileage)}>
      <FullResults request={request} items={items.map(({ id, label }) => ({ ...results.get(id), id, label }))} />
    </Section>
  )
}

/**
 * Tóm tắt để quyết định mua, và nút theo vai trò. Người lập giá thấy nút duyệt bị khóa kèm lý do.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F36
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F37
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F38
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F137
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F138
 */
export default function PurchaseReview({ request, can, userId, showSlips, busy, disabled, onRevise, onSend, onApprove, onReject, onReturn, onCancelDecision }) {
  const [confirming, setConfirming] = useState(false)
  const { status, offers, quotes, purchase, decision } = request
  const offer = offers.at(-1)
  if (!offer) return <DraftResults request={request} />
  const refused = status === 'SALE_AGREED' && purchase?.status === 'REJECTED'
  const own = can.decidePurchase && ownWork(request, userId)

  return (
    <Section title={TITLES[status] ?? 'Giá mua lần gần nhất'} icon={<AuditOutlined />}>
      <div className={shared.stack}>
        {refused && <Alert showIcon type="warning" title={`Manager đã từ chối kết quả: ${purchase.reason}`}
          description="Bạn có thể sửa giá để khách trả lời lại, gửi lại cho Manager, hoặc trả xe." />}
        {status === 'PURCHASE_REVIEW' && !can.decidePurchase && <Alert showIcon type="info" title="Đang chờ Manager duyệt mua." />}
        {own && <Alert showIcon type="info" title={own} />}
        <ScoreSummary items={offer.items} title="Điểm trung bình lần 2" />
        <Facts request={request} offer={offer} />
        {isShowroomAnswer(decision) && (showSlips || can.cancelDecision) && <div>
          <h3>Phiếu khách đã ký</h3>
          {showSlips && <DecisionProof requestId={request.id} slipIds={decision.slipIds} read={decisionApi.readSlip} />}
          {can.cancelDecision && <Button danger disabled={disabled} onClick={onCancelDecision}>Hủy câu trả lời đã ghi</Button>}
        </div>}
        <Concerns quote={quotes.at(-1)} offer={offer} />
        {offer.note && <p className={shared.longText}>Ghi chú cho khách: {offer.note}</p>}
        <FullResults request={request} items={offer.items} />
      </div>
      {(can.revise || can.sendPurchase || can.decidePurchase) && <div className={shared.actions}>
        {can.returnCar ? <Button danger disabled={disabled} onClick={onReturn}>Trả xe</Button> : <span />}
        <div className={shared.endActions}>
          {can.revise && <Button disabled={disabled} onClick={onRevise}>Sửa giá mua</Button>}
          {can.sendPurchase && <Button type="primary" icon={<SendOutlined />} loading={busy === 'sendPurchase'} disabled={disabled && busy !== 'sendPurchase'}
            onClick={onSend}>{refused ? 'Gửi lại Manager' : 'Gửi Manager duyệt'}</Button>}
          {can.decidePurchase && <>
            <Button danger disabled={disabled} onClick={onReject}>Từ chối kết quả</Button>
            <Button type="primary" loading={busy === 'approve'} disabled={(disabled && busy !== 'approve') || !can.approvePurchase}
              onClick={() => setConfirming(true)}>Đồng ý mua</Button>
          </>}
        </div>
      </div>}
      <Modal open={confirming} title="Đồng ý mua xe này?" okText="Đồng ý mua" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onApprove() }}>
        <p>Showroom mua với giá <strong>{formatPrice(offer.priceVnd)}</strong>. Khách sẽ nhận email. Quyết định này không đổi lại được.</p>
        <p>Hệ thống chưa tự tạo xe trong kho, hợp đồng hay thanh toán.</p>
      </Modal>
    </Section>
  )
}

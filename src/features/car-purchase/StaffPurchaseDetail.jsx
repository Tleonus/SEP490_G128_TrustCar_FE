import { useCallback } from 'react'
import { Alert, Skeleton } from 'antd'
import { CarOutlined, PhoneOutlined, WalletOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { formatPrice } from '../../utils/format'
import { ADMIN_PATHS } from '../../router/paths'
import DetailLayout from '../sell-car/DetailLayout'
import { Section, Timestamp } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import { AcceptedPolicy } from './DepositPolicy'
import DepositReceipt from './DepositReceipt'
import { depositMethodLabel } from './policyRules'
import { staffPurchaseApi } from './purchaseApi'
import { PurchaseCar, PurchaseLoadError, PurchaseStatusTag } from './PurchaseParts'
import { depositLabel, paymentPlanLabel, staffActions, visitPassed } from './purchaseRules'
import { PurchaseHistory, PurchaseSteps } from './PurchaseTimeline'
import StaffDepositRecorder, { PaymentConfirmation, SignedSlips } from './StaffDepositRecorder'
import StaffPurchaseActions from './StaffPurchaseActions'
import { useNow } from '../../hooks/useNow'
import { usePurchaseRecord } from './usePurchaseRecord'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

function Customer({ request }) {
  const { customer, contactPhone, desiredPriceVnd, paymentPlan, note } = request
  return (
    <Section title="Khách hàng" icon={<PhoneOutlined />}>
      <dl className={sell.costs}>
        <div><dt>Tên</dt><dd>{customer?.fullName || 'Chưa có tên'}</dd></div>
        <div><dt>Số liên hệ</dt><dd><a href={`tel:${contactPhone}`}>{contactPhone}</a></dd></div>
        {customer?.email && <div><dt>Email</dt><dd>{customer.email}</dd></div>}
        <div><dt>Cách mua</dt><dd>{paymentPlanLabel(paymentPlan)}</dd></div>
        <div><dt>Giá mong muốn</dt><dd>{desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(desiredPriceVnd)}</dd></div>
        {note && <div><dt>Ghi chú</dt><dd className={sell.longText}>{note}</dd></div>}
      </dl>
    </Section>
  )
}

/** Tình trạng cọc và lối sang trang đặt cọc để hủy, hoàn tiền. */
function DepositFacts({ request }) {
  const { deposit, refundableUntil, policy, policySlips } = request
  if (!deposit || request.depositState === 'PENDING') return null
  const accepted = policySlips.filter(({ policyVersion }) => policyVersion === policy?.version)
  return (
    <Section title="Tiền cọc" icon={<WalletOutlined />}>
      <div className={styles.stack}>
        <dl className={sell.definitionGrid}>
          <div><dt>Tình trạng</dt><dd>{depositLabel(request)}</dd></div>
          <div><dt>Số tiền</dt><dd>{formatPrice(deposit.depositAmount)}</dd></div>
          <div><dt>Mã đặt cọc</dt><dd>{deposit.depositCode}</dd></div>
          <div><dt>Cách trả</dt><dd>{depositMethodLabel(deposit.paymentProvider)}</dd></div>
          {request.depositState === 'PAID' && <div><dt>Giữ xe đến</dt><dd>{formatVisit(deposit.expiresAt)}</dd></div>}
          {refundableUntil && <div><dt>Khách báo hủy được hoàn trước</dt><dd>{formatVisit(refundableUntil)}</dd></div>}
        </dl>
        <p className={styles.hint}>Hủy lượt giữ xe hoặc ghi nhận hoàn cọc ở <Link to={`${ADMIN_PATHS.deposits}?ma=${encodeURIComponent(deposit.depositCode)}`}>trang Đặt cọc</Link>.</p>
        <SignedSlips requestId={request.id} slips={accepted} />
        <AcceptedPolicy policy={policy} />
      </div>
    </Section>
  )
}

function Overview({ request, user, record, now }) {
  const waitingForVisit = visitPassed(request, now) && request.status !== 'CANCELLED'
  return (
    <Section title={`Đơn ${request.code}`} icon={<CarOutlined />}>
      <div className={styles.stack}>
        <div className={sell.detailSubtitle}>
          <PurchaseStatusTag status={request.status} staff />
          <span>{depositLabel(request)}</span>
          <span>Gửi lúc <Timestamp value={request.createdAt} />{request.createdByStaff && ', nhân viên tạo giúp'}</span>
        </div>
        <PurchaseSteps request={request} />
        <PurchaseCar car={request.car} />
        <dl className={sell.definitionGrid}>
          <div><dt>Giờ hẹn xem xe</dt><dd>{formatVisit(request.visit.scheduledAt)}</dd></div>
          <div><dt>Người phụ trách</dt><dd>{request.handler?.name || 'Chưa có người phụ trách'}</dd></div>
        </dl>
        {waitingForVisit && <Alert showIcon type="info" title="Đã qua giờ hẹn. Ghi kết quả buổi xem xe ở trang Lịch lái thử." />}
        <StaffPurchaseActions request={request} user={user} record={record} />
      </div>
    </Section>
  )
}

/**
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F14
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F17
 */
export default function StaffPurchaseDetail({ id, user, keptVisit = false }) {
  const record = usePurchaseRecord(useCallback((options) => staffPurchaseApi.get(id, options), [id]))
  const { loading, request, error, reload, busy, act, message, clear } = record
  const now = useNow()
  if (!request) return loading ? <Skeleton active /> : <PurchaseLoadError error={error} onRetry={reload} />
  const can = staffActions(request, user)
  return (
    <DetailLayout side={<><Customer request={request} /><PurchaseHistory history={request.history} /></>}>
      <div className={sell.messages} role="status">
        {message && <Alert showIcon type={message.type} title={message.title} closable={{ onClose: clear }} />}
        {keptVisit && !message && <Alert showIcon type="info" title="Khách đã có lịch xem xe này từ trước nên đơn dùng lịch đó. Bấm Đổi giờ hẹn nếu khách muốn giờ khác." />}
        {error && <PurchaseLoadError error={error} onRetry={reload} />}
        {request.reviewRequired && <Alert showIcon type="warning" title="Khoản cọc của đơn này cần kiểm tra"
          description="Có thể khách trả tiền sau khi hết hạn, hoặc trả hai lần. Hãy đối chiếu ở trang Đặt cọc." />}
      </div>
      <Overview request={request} user={user} record={record} now={now} />
      {can.confirmPayment && <PaymentConfirmation request={request} busy={busy} act={act} />}
      {can.recordDeposit && <StaffDepositRecorder request={request} busy={busy} act={act} now={now} />}
      <DepositFacts request={request} />
      <DepositReceipt request={request} customerName={request.customer?.fullName} />
    </DetailLayout>
  )
}

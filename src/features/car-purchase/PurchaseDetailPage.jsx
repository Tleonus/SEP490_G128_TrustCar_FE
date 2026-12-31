import { useCallback, useState } from 'react'
import { Alert, Button, Input, Modal, Skeleton } from 'antd'
import { ArrowLeftOutlined, CalendarOutlined, PhoneOutlined } from '@ant-design/icons'
import { Link, useLocation, useParams } from 'react-router-dom'
import { formatPrice } from '../../utils/format'
import { createVnpayPaymentUrl } from '../deposits/api/depositApi'
import useVnpayPolicy from '../deposits/hooks/useVnpayPolicy'
import ContactPanel from '../sell-car/ContactPanel'
import DetailLayout from '../sell-car/DetailLayout'
import { Field, Section } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import DepositChoice from './DepositChoice'
import DepositReceipt from './DepositReceipt'
import DepositStatus from './DepositStatus'
import { customerPurchaseApi } from './purchaseApi'
import { PurchaseCar, PurchaseLoadError, PurchaseStatusTag } from './PurchaseParts'
import { customerActions, MAX_NOTE, nextStep, paymentPlanLabel, purchaseErrorText } from './purchaseRules'
import { PurchaseHistory, PurchaseSteps } from './PurchaseTimeline'
import { useNow } from './useNow'
import { usePurchaseRecord } from './usePurchaseRecord'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

function CancelDialog({ busy, onClose, onConfirm }) {
  const [reason, setReason] = useState('')
  return (
    <Modal open title="Hủy đơn mua xe?" okText="Hủy đơn" cancelText="Giữ đơn" okButtonProps={{ danger: true }}
      cancelButtonProps={{ disabled: busy }} confirmLoading={busy} onCancel={busy ? undefined : onClose} onOk={() => onConfirm(reason.trim())}>
      <div className={sell.stack}>
        <p>Lịch xem xe của đơn này cũng bị hủy. Bạn có thể gửi đơn mới nếu xe còn bán.</p>
        <Field id="cancel-reason" label="Lý do (không bắt buộc)">
          <Input.TextArea id="cancel-reason" rows={3} maxLength={MAX_NOTE} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

function Summary({ request }) {
  return (
    <Section title="Thông tin đơn" icon={<CalendarOutlined />}>
      <PurchaseCar car={request.car} />
      <dl className={sell.costs}>
        <div><dt>Giờ hẹn xem xe</dt><dd>{formatVisit(request.visit.scheduledAt)}</dd></div>
        <div><dt>Người phụ trách</dt><dd>{request.handler?.name || 'Showroom đang sắp xếp'}</dd></div>
        <div><dt>Cách mua</dt><dd>{paymentPlanLabel(request.paymentPlan)}</dd></div>
        <div><dt>Giá mong muốn</dt><dd>{request.desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(request.desiredPriceVnd)}</dd></div>
        <div><dt>Số điện thoại</dt><dd>{request.contactPhone}</dd></div>
        {request.note && <div><dt>Ghi chú</dt><dd className={sell.longText}>{request.note}</dd></div>}
      </dl>
    </Section>
  )
}

/** Hủy được khi chưa có tiền cọc; đã cọc thì chỉ cách liên hệ. @ears .sdd/features/car-purchase/SPEC.md#REQ-F11 */
function EndPurchase({ request, busy, onCancel }) {
  const { cancel, contact } = customerActions(request)
  const phone = request.showroom?.phone
  if (contact) {
    return (
      <Alert showIcon type="info" title="Muốn hủy đơn đã cọc?" description="Hãy gọi showroom. Tiền cọc được hoàn hay không theo chính sách bạn đã đồng ý."
        action={phone && <Button icon={<PhoneOutlined />} href={`tel:${phone.replace(/\s/g, '')}`}>Gọi {phone}</Button>} />
    )
  }
  return cancel ? <div className={styles.actionRow}><Button danger disabled={busy} onClick={onCancel}>Hủy đơn</Button></div> : null
}

/**
 * Các thao tác của khách trên đơn. Đồng ý chính sách và chọn VNPay thì mở luôn cổng thanh toán.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F07
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F09
 */
function useCustomerActions(id, record) {
  const { request, act, show } = record
  const [opening, setOpening] = useState(false)

  async function openGateway(depositId) {
    setOpening(true)
    try {
      const { paymentUrl } = await createVnpayPaymentUrl(depositId)
      window.location.assign(paymentUrl)
    } catch (failure) {
      show('error', `Chưa mở được trang VNPay. ${purchaseErrorText(failure)}`)
      setOpening(false)
    }
  }

  return {
    opening,
    pay: () => openGateway(request.deposit.id),
    skip: () => act(() => customerPurchaseApi.skipDeposit(id, { version: request.version }), 'Đã ghi nhận. Hẹn gặp bạn tại showroom.'),
    cancel: (reason) => act(() => customerPurchaseApi.cancel(id, { version: request.version, reason }), 'Đã hủy đơn mua xe.'),
    async accept(command) {
      let started
      const done = await act(async () => {
        started = await customerPurchaseApi.startDeposit(id, { version: request.version, ...command })
        return started
      })
      if (done === true && started.deposit?.paymentProvider === 'VNPAY') await openGateway(started.deposit.id)
      return done
    },
  }
}

function PurchaseDetail({ id, sent }) {
  const record = usePurchaseRecord(useCallback((options) => customerPurchaseApi.get(id, options), [id]))
  const { loading, request, error, reload, message } = record
  const actions = useCustomerActions(id, record)
  const vnpay = useVnpayPolicy()
  const now = useNow()
  const [cancelling, setCancelling] = useState(false)
  if (!request) return loading ? <Skeleton active /> : <PurchaseLoadError error={error} onRetry={reload} />
  const busy = record.busy || actions.opening
  const { choose, deposit } = customerActions(request)

  async function accept(command) {
    // Chính sách đổi hoặc xe vừa có người cọc: tải bản mới để khách đọc lại.
    if (await actions.accept(command) !== true) reload()
  }
  async function cancel(reason) {
    await actions.cancel(reason)
    setCancelling(false)
  }

  return (
    <DetailLayout side={<><Summary request={request} /><ContactPanel /></>}>
      <div className={sell.messages} role="status">
        {sent && !message && request.status === 'SUBMITTED' && <Alert showIcon type="success" title={`Đã gửi đơn ${request.code}. Showroom sẽ liên hệ để xác nhận lịch xem xe.`} />}
        {message && <Alert showIcon type={message.type} title={message.title} closable={{ onClose: record.clear }} />}
        {error && <PurchaseLoadError error={error} onRetry={reload} />}
      </div>
      <Section title={`Đơn ${request.code}`}>
        <div className={styles.stack}>
          <div><PurchaseStatusTag status={request.status} /></div>
          <PurchaseSteps request={request} />
          <p className={styles.next}>{nextStep(request, now)}</p>
        </div>
      </Section>
      {(choose || deposit) && <DepositChoice request={request} vnpay={vnpay} busy={busy} now={now} onSkip={actions.skip} onAccept={accept} />}
      {!deposit && <DepositStatus request={request} vnpay={vnpay} busy={busy} now={now} onPay={actions.pay} onExpire={reload} />}
      <DepositReceipt request={request} />
      <PurchaseHistory history={request.history} />
      <EndPurchase request={request} busy={busy} onCancel={() => setCancelling(true)} />
      {cancelling && <CancelDialog busy={busy} onClose={() => setCancelling(false)} onConfirm={cancel} />}
    </DetailLayout>
  )
}

/**
 * Một đơn mua của khách: /don-mua/:id.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F05
 */
export default function PurchaseDetailPage() {
  const { id } = useParams()
  const { state } = useLocation()
  return (
    <div className={sell.shell}>
      <header className={sell.intro}>
        <Link className={sell.backLink} to="/don-mua"><ArrowLeftOutlined /> Đơn mua của tôi</Link>
        <h1>Đơn mua xe</h1>
      </header>
      <PurchaseDetail key={id} id={id} sent={Boolean(state?.sent)} />
    </div>
  )
}

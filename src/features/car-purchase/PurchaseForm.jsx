import { Alert, Button, Input, Radio, Skeleton } from 'antd'
import { MessageOutlined, SendOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { openLiveChatWidget } from '../../services/liveChatService'
import { Field, PriceInput } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import SlotPicker from '../test-drive-booking/components/SlotPicker'
import guest from '../test-drive-booking/styles/BookingGuest.module.css'
import { isTooFarForDeposit } from './policyRules'
import { MAX_NOTE, PAYMENT_PLANS } from './purchaseRules'
import { useNow } from '../../hooks/useNow'
import { usePurchaseForm } from './usePurchaseForm'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

function Step({ number, title, hint, children }) {
  return (
    <section className={guest.section} aria-label={title}>
      <div className={guest.stepRow}>
        <span className={guest.stepBadge} aria-hidden>{number}</span>
        <span className={guest.stepText}>
          <span className={guest.stepTitle}>{title}</span>
          {hint && <span className={guest.stepHint}>{hint}</span>}
        </span>
      </div>
      {children}
    </section>
  )
}

function Contact({ purchase }) {
  const { profile, form, errors, change, busy } = purchase
  return (
    <Step number={1} title="Thông tin liên hệ" hint="Showroom gọi số này để xác nhận lịch xem xe">
      <div className={sell.fieldGrid}>
        <Field id="purchase-name" label="Họ và tên">
          <Input id="purchase-name" size="large" value={profile?.fullName ?? ''} readOnly aria-describedby="purchase-name-note" />
          <small id="purchase-name-note" className={styles.hint}>Lấy từ hồ sơ. <Link to="/profile">Sửa hồ sơ</Link></small>
        </Field>
        <Field id="purchase-phone" label="Số điện thoại" required error={errors.contactPhone}>
          <Input id="purchase-phone" size="large" type="tel" autoComplete="tel" maxLength={30} value={form.contactPhone} disabled={busy}
            status={errors.contactPhone ? 'error' : undefined} aria-invalid={Boolean(errors.contactPhone)}
            aria-describedby={errors.contactPhone ? 'purchase-phone-error' : undefined}
            onChange={(event) => change({ contactPhone: event.target.value })} />
        </Field>
      </div>
    </Step>
  )
}

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F03 */
function VisitTime({ purchase, car, now }) {
  const { visit, slots, choice, errors } = purchase
  if (visit) {
    return (
      <Step number={2} title="Lịch xem xe">
        <Alert showIcon type="info" title={`Bạn đã có lịch xem xe này: ${formatVisit(visit.scheduledAt)}`}
          description={<>Đơn mua dùng luôn lịch này. Muốn đổi giờ, hãy vào <Link to="/lich-hen">Lịch hẹn của tôi</Link>.</>} />
      </Step>
    )
  }
  const late = choice.validStart && isTooFarForDeposit({ visitAt: choice.validStart }, now)
  return (
    <section className={guest.section} aria-label="Chọn ngày và giờ xem xe">
      <SlotPicker variant="guest" status={slots.status} days={slots.days} error={slots.error} selectedDate={choice.activeDate}
        selectedStart={choice.validStart} carNames={{ [car.id]: car.title }} onSelectDate={choice.selectDate}
        onSelectSlot={choice.selectSlot} onRetry={slots.reload} />
      {late && <Alert showIcon type="info" title="Muốn cọc giữ xe thì hãy chọn giờ trong 7 ngày tới" description="Hẹn xa hơn vẫn được, nhưng showroom chưa nhận cọc cho lịch này." />}
      {errors.scheduledAt && <small className={sell.errorText} role="alert">{errors.scheduledAt}</small>}
    </section>
  )
}

function Wishes({ purchase }) {
  const { form, errors, change, busy } = purchase
  return (
    <Step number={3} title="Cách mua" hint="Giúp nhân viên tư vấn sát hơn, chưa phải cam kết">
      <div className={sell.field} role="group" aria-labelledby="purchase-plan">
        <strong id="purchase-plan" className={styles.groupLabel}>Bạn định trả tiền thế nào?</strong>
        <Radio.Group className={styles.plans} value={form.paymentPlan} options={PAYMENT_PLANS} disabled={busy}
          onChange={(event) => change({ paymentPlan: event.target.value })} />
      </div>
      <Field id="purchase-price" label="Giá mong muốn (không bắt buộc)">
        <PriceInput id="purchase-price" value={form.desiredPriceVnd} disabled={busy} onChange={(desiredPriceVnd) => change({ desiredPriceVnd })} />
        <small className={styles.hint}>Giá bán cuối cùng thống nhất tại showroom sau khi bạn xem xe.</small>
      </Field>
      <Field id="purchase-note" label="Ghi chú (không bắt buộc)" error={errors.note}>
        <Input.TextArea id="purchase-note" rows={3} maxLength={MAX_NOTE} showCount value={form.note} disabled={busy}
          placeholder="Ví dụ: muốn lái thử, cần tư vấn vay" onChange={(event) => change({ note: event.target.value })} />
      </Field>
    </Step>
  )
}

/**
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F02
 * @param {{ id: string, title: string, vehicleCode: string }} car
 * @param {(request: object) => void} onSent
 */
export default function PurchaseForm({ car, onSent }) {
  const purchase = usePurchaseForm(car, onSent)
  const now = useNow()
  const { loading, problem, busy, submit } = purchase
  if (loading) return <Skeleton active />
  return (
    <form className={styles.form} noValidate onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <Contact purchase={purchase} />
      <VisitTime purchase={purchase} car={car} now={now} />
      <Wishes purchase={purchase} />
      {problem && <Alert showIcon type="error" role="alert" title={problem.text}
        action={problem.link && <Link className={styles.link} to={problem.link.to}>{problem.link.label}</Link>} />}
      <div className={styles.submitRow}>
        <Button size="large" icon={<MessageOutlined />} onClick={() => openLiveChatWidget({ vehicleCode: car.vehicleCode })}>Chat với tư vấn</Button>
        <Button type="primary" htmlType="submit" size="large" icon={<SendOutlined />} loading={busy}>Gửi đơn mua xe</Button>
      </div>
      <p className={styles.hint}>Gửi đơn chưa phải trả tiền. Showroom xác nhận lịch xong bạn mới chọn cọc giữ xe hay không.</p>
    </form>
  )
}

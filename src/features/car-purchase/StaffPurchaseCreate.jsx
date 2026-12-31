import { useState } from 'react'
import { Alert, Button, Input, Modal, Radio, Steps } from 'antd'
import { Field, PriceInput } from '../sell-car/SellCarCommon'
import { submissionFor } from '../sell-car/sellRequestRules'
import CarPicker from '../test-drive-booking/components/CarPicker'
import CustomerSearch from '../test-drive-booking/components/CustomerSearch'
import StaffSlotPicker from '../test-drive-booking/components/StaffSlotPicker'
import { useCustomerSearch } from '../test-drive-booking/hooks/useCustomerSearch'
import { useRunOnce } from '../test-drive-booking/hooks/useRunOnce'
import { useSlotChoice } from '../test-drive-booking/hooks/useSlotChoice'
import { useStaffSlots } from '../test-drive-booking/hooks/useSlots'
import { sameInstant } from '../test-drive-booking/utils/vnTime'
import { staffPurchaseApi } from './purchaseApi'
import { errorCode, MAX_NOTE, PAYMENT_PLANS, purchaseErrorText, purchaseFormErrors } from './purchaseRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

const newId = () => globalThis.crypto?.randomUUID?.() || `ref-${Date.now()}-${Math.random().toString(16).slice(2)}`
const STEPS = [{ title: 'Tìm khách' }, { title: 'Chọn xe' }, { title: 'Hẹn và gửi' }]
const EMPTY = { contactPhone: '', paymentPlan: 'UNDECIDED', desiredPriceVnd: null, note: '' }

/**
 * Nhân viên tạo đơn giúp khách ghé showroom hoặc gọi điện, dùng lại bộ đặt lịch hộ. Lịch và đơn được xác nhận luôn.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F19
 */
function useStaffPurchase(onCreated) {
  const [step, setStep] = useState(0)
  const [customer, setCustomer] = useState(null)
  const [car, setCar] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [checked, setChecked] = useState(false)
  const [submission, setSubmission] = useState(null)
  const [problem, setProblem] = useState('')
  const { busy, run } = useRunOnce()
  const { search, runSearch } = useCustomerSearch()
  const slots = useStaffSlots({ carIds: car ? [car.id] : [], enabled: step === 2 })
  const choice = useSlotChoice(slots)
  const found = purchaseFormErrors(form, { hasSlot: Boolean(choice.validStart) })

  function fail(error) {
    setProblem(purchaseErrorText(error))
    const code = errorCode(error)
    if (code === 'CUSTOMER_NOT_FOUND') { setCustomer(null); setStep(0) }
    if (['APPOINTMENT_CONFLICT', 'APPOINTMENT_CAPACITY_FULL', 'APPOINTMENT_SLOT_INVALID'].includes(code)) { choice.clearSlot(); slots.reload() }
  }
  const submit = () => run(async () => {
    setChecked(true)
    setProblem('')
    if (Object.keys(found).length) return
    const content = {
      customerId: customer._id, carId: car.id, contactPhone: form.contactPhone, paymentPlan: form.paymentPlan,
      desiredPriceVnd: form.desiredPriceVnd || null, note: form.note.trim(), scheduledAt: choice.validStart,
    }
    const next = submissionFor(submission, content, newId)
    setSubmission(next)
    try {
      const request = await staffPurchaseApi.create({ ...content, requestRef: next.requestRef })
      // Khách đã có lịch mở cho xe này thì backend dùng lịch đó, không dùng giờ vừa chọn.
      onCreated(request, { keptVisit: !sameInstant(request.visit.scheduledAt, content.scheduledAt) })
    } catch (error) {
      fail(error)
    }
  })
  return {
    step, customer, car, form, search, runSearch, slots, choice, problem, busy, submit, errors: checked ? found : {},
    chooseCustomer: (item) => { setCustomer(item); setForm({ ...form, contactPhone: item.phone ?? '' }); setProblem(''); setStep(1) },
    chooseCar: (item) => { setCar(item); choice.clearSlot(); setProblem('') },
    dropCar: () => { setCar(null); choice.clearSlot() },
    change: (changes) => setForm((current) => ({ ...current, ...changes })),
    next: () => setStep(2),
    back: () => { setProblem(''); setStep((current) => Math.max(0, current - 1)) },
  }
}

function Details({ purchase }) {
  const { car, slots, choice, form, errors, change, busy } = purchase
  return (
    <>
      <StaffSlotPicker status={slots.status} days={slots.days} error={slots.error} selectedDate={choice.activeDate} selectedStart={choice.validStart}
        carNames={{ [car.id]: car.title }} onSelectDate={choice.selectDate} onSelectSlot={choice.selectSlot} onRetry={slots.reload} />
      {errors.scheduledAt && <small className={sell.errorText} role="alert">{errors.scheduledAt}</small>}
      <Field id="staff-purchase-phone" label="Số liên hệ" required error={errors.contactPhone}>
        <Input id="staff-purchase-phone" size="large" type="tel" maxLength={30} value={form.contactPhone} disabled={busy}
          status={errors.contactPhone ? 'error' : undefined} onChange={(event) => change({ contactPhone: event.target.value })} />
      </Field>
      <div className={sell.field} role="group" aria-labelledby="staff-purchase-plan">
        <strong id="staff-purchase-plan" className={styles.groupLabel}>Khách định trả tiền thế nào?</strong>
        <Radio.Group className={styles.plans} value={form.paymentPlan} options={PAYMENT_PLANS} disabled={busy}
          onChange={(event) => change({ paymentPlan: event.target.value })} />
      </div>
      <Field id="staff-purchase-price" label="Giá khách mong muốn (không bắt buộc)">
        <PriceInput id="staff-purchase-price" value={form.desiredPriceVnd} disabled={busy} onChange={(desiredPriceVnd) => change({ desiredPriceVnd })} />
      </Field>
      <Field id="staff-purchase-note" label="Ghi chú (không bắt buộc)" error={errors.note}>
        <Input.TextArea id="staff-purchase-note" rows={2} maxLength={MAX_NOTE} value={form.note} disabled={busy} onChange={(event) => change({ note: event.target.value })} />
      </Field>
    </>
  )
}

function footerOf({ step, car, busy, back, next, submit }, onClose) {
  if (step === 0) return [<Button key="close" onClick={onClose}>Đóng</Button>]
  const previous = <Button key="back" disabled={busy} onClick={back}>Quay lại</Button>
  if (step === 1) return [previous, <Button key="next" type="primary" disabled={!car} onClick={next}>Tiếp tục</Button>]
  return [previous, <Button key="submit" type="primary" loading={busy} onClick={submit}>Tạo đơn và xác nhận lịch</Button>]
}

/** Nội dung được dựng mới mỗi lần mở, nên luôn bắt đầu từ bước tìm khách. */
export default function StaffPurchaseCreate({ onClose, onCreated }) {
  const purchase = useStaffPurchase(onCreated)
  const { step, customer, car, busy, problem } = purchase
  const close = () => { if (!busy) onClose() }
  return (
    <Modal open title="Tạo đơn mua giúp khách" onCancel={close} footer={footerOf(purchase, close)} width="min(720px, calc(100vw - 24px))"
      mask={{ closable: false }} keyboard={!busy} styles={{ body: { maxHeight: '72vh', overflowY: 'auto', overflowX: 'hidden' } }}>
      <div className={styles.stack}>
        <Steps className={styles.steps} size="small" current={step} items={STEPS} responsive={false} />
        {step > 0 && <p>Khách: <strong>{customer.fullName}</strong> · {customer.phone}</p>}
        {step === 0 && <CustomerSearch search={purchase.search} onSearch={purchase.runSearch} onChoose={purchase.chooseCustomer} />}
        {step === 1 && <CarPicker label="Xe khách muốn mua" max={1} selected={car ? [car] : []} onAdd={purchase.chooseCar} onRemove={purchase.dropCar} />}
        {step === 2 && <><p>Xe: <strong>{car.title}</strong></p><Details purchase={purchase} /></>}
        {problem && <Alert showIcon type="error" title={problem} />}
      </div>
    </Modal>
  )
}

import { useState } from 'react'
import { Button, Checkbox, Input, Modal, Radio } from 'antd'
import { formatPrice } from '../../utils/format'
import { findPaymentErrors, formatDay, methodLabel, PAYMENT_METHODS } from './contractRules'
import { Field, Timestamp } from './SellCarCommon'
import { vietnamDate } from './visitTime'
import styles from './Contract.module.css'
import inspection from './Inspection.module.css'
import shared from './SellCar.module.css'

/** Mọi lần ghi nhận, kể cả lần đã hủy. */
export function PaymentList({ payments }) {
  return payments.map((item) => (
    <div key={item.id}>
      {item.voidedAt ? <p className={styles.voided}>
        Đã hủy: {formatPrice(item.amountVnd)}, {item.voidedBy?.name || 'Manager'} hủy lúc <Timestamp value={item.voidedAt} />. Lý do: {item.voidReason}
      </p> : <dl className={styles.terms}>
        <div><dt>Đã nhận</dt><dd>{formatPrice(item.amountVnd)}</dd></div>
        <div><dt>Hình thức</dt><dd>{methodLabel(item.method)}</dd></div>
        <div><dt>Ngày nhận</dt><dd>{formatDay(item.receivedOn)}</dd></div>
        {item.reference && <div><dt>Mã giao dịch</dt><dd>{item.reference}</dd></div>}
        <div><dt>Người ghi</dt><dd>{item.recordedBy?.name || 'Chưa có tên'}</dd></div>
      </dl>}
    </div>
  ))
}

/**
 * Ghi lại khoản khách đã nộp ở ngoài hệ thống; trang này không thu tiền.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F51
 */
export default function ContractPayment({ request, busy, disabled, onRecord }) {
  const [today] = useState(() => vietnamDate(Date.now()))
  const [input, setInput] = useState({ method: null, receivedOn: today, reference: '' })
  const [errors, setErrors] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [received, setReceived] = useState(false)
  const amountVnd = request.contract.versions.at(-1).terms.payableVnd
  const { signedOn } = request.contract.signature
  const transfer = input.method === 'TRANSFER'

  function change(values) {
    setInput((current) => ({ ...current, ...values }))
    setErrors(null)
  }
  function check() {
    const found = findPaymentErrors(input, { today, signedOn })
    setErrors(found)
    setReceived(false)
    if (!found) setConfirming(true)
  }
  const command = () => ({
    version: request.version, amountVnd, method: input.method, receivedOn: input.receivedOn, reference: transfer ? input.reference.trim() : null,
  })

  return (
    <div>
      <h3 className={styles.subtitle}>Ghi nhận khách nộp tiền</h3>
      <div className={styles.form}>
        <div><p>Khoản phải nộp theo hợp đồng</p><p className={styles.amount}>{formatPrice(amountVnd)}</p></div>
        <div className={shared.field}>
          <strong id="payment-method">Hình thức<span className={shared.required} aria-hidden="true"> *</span></strong>
          <Radio.Group className={inspection.choices} optionType="button" buttonStyle="solid" size="large" options={PAYMENT_METHODS} disabled={disabled}
            aria-labelledby="payment-method" value={input.method} onChange={(event) => change({ method: event.target.value })} />
          {errors?.method && <small className={shared.errorText}>{errors.method}</small>}
        </div>
        <Field id="payment-day" label="Ngày nhận" required error={errors?.receivedOn}>
          <Input id="payment-day" type="date" size="large" min={signedOn} max={today} value={input.receivedOn} disabled={disabled}
            status={errors?.receivedOn ? 'error' : undefined} onChange={(event) => change({ receivedOn: event.target.value })} />
        </Field>
        {transfer && <Field id="payment-reference" label="Mã giao dịch" required error={errors?.reference}>
          <Input id="payment-reference" size="large" maxLength={100} value={input.reference} disabled={disabled}
            status={errors?.reference ? 'error' : undefined} onChange={(event) => change({ reference: event.target.value })} />
        </Field>}
      </div>
      <div className={styles.pagePhotos}>
        <Button type="primary" loading={busy === 'recordPayment'} disabled={disabled && busy !== 'recordPayment'} onClick={check}>Ghi nhận đã nhận tiền</Button>
      </div>
      <Modal open={confirming} title="Showroom đã nhận đủ tiền?" okText="Ghi nhận" cancelText="Xem lại" okButtonProps={{ disabled: !received }}
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onRecord(command()) }}>
        <div className={shared.stack}>
          <p><strong>{formatPrice(amountVnd)}</strong>, {methodLabel(input.method).toLowerCase()}, ngày {formatDay(input.receivedOn)}. Khách sẽ nhận email. Ghi rồi thì chỉ Manager hủy được.</p>
          <Checkbox checked={received} onChange={(event) => setReceived(event.target.checked)}>Tôi đã kiểm tra và showroom đã nhận đủ khoản này</Checkbox>
        </div>
      </Modal>
    </div>
  )
}

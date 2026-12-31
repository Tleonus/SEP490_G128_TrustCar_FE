import { useState } from 'react'
import { Alert, Button, Checkbox, Radio } from 'antd'
import { formatPrice } from '../../utils/format'
import { Field, PriceInput } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import { amountError, canPay, depositMethodLabel, isPastRefund } from './policyRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

/**
 * Nội dung chính sách cọc đúng như backend trả, kể cả bản đã đồng ý trước đây.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F07
 */
export function PolicyText({ policy }) {
  return (
    <div className={styles.stack}>
      <dl className={sell.definitionGrid}>
        <div><dt>Xe</dt><dd>{policy.car.title}, mã {policy.car.vehicleCode}</dd></div>
        <div><dt>Giá niêm yết</dt><dd>{formatPrice(policy.listedPriceVnd)}</dd></div>
        <div><dt>Giờ hẹn xem xe</dt><dd>{formatVisit(policy.visitAt)}</dd></div>
        <div><dt>Trả cọc rồi thì giữ xe đến</dt><dd>{formatVisit(policy.paidHoldUntil)}</dd></div>
      </dl>
      <ul className={styles.terms}>{policy.terms.map((term) => <li key={term}>{term}</li>)}</ul>
      <h3 className={styles.subTitle}>Khi nào được hoàn cọc, khi nào mất cọc</h3>
      <dl className={styles.cases}>
        {policy.cases.map(({ code, situation, result }) => <div key={code}><dt>{situation}</dt><dd>{result}</dd></div>)}
      </dl>
    </div>
  )
}

/** Bản khách đã đồng ý, gập lại để xem khi cần. */
export function AcceptedPolicy({ policy }) {
  if (!policy?.acceptedAt) return null
  return (
    <details className={styles.folded}>
      <summary>Xem chính sách cọc đã đồng ý lúc {formatVisit(policy.acceptedAt)}</summary>
      {policy.intact === false && <Alert showIcon type="error" title="Nội dung lưu không khớp bản đã đồng ý. Hãy báo quản trị hệ thống." />}
      <PolicyText policy={policy} />
    </details>
  )
}

function Provider({ value, vnpay, onChange, disabled }) {
  return (
    <div className={sell.field} role="group" aria-labelledby="deposit-provider">
      <strong id="deposit-provider" className={styles.groupLabel}>Cách trả tiền cọc</strong>
      <Radio.Group className={styles.providers} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        <Radio value="VNPAY" disabled={!vnpay.enabled}>
          {depositMethodLabel('VNPAY')}
          <small>{vnpay.enabled ? 'Trả ngay bằng thẻ ATM, mã QR hoặc thẻ quốc tế.' : 'Cổng VNPay đang tạm tắt.'}</small>
        </Radio>
        <Radio value="MANUAL">
          {depositMethodLabel('MANUAL')}
          <small>Showroom kiểm tra đã nhận tiền rồi mới xác nhận.</small>
        </Radio>
      </Radio.Group>
    </div>
  )
}

/**
 * Khách đọc chính sách, chọn số tiền và cách trả. Dấu đồng ý gắn với đúng bản đang đọc, nên bản mới phải đồng ý lại.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F07
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F08
 * @param {(command: { policyVersion: string, amountVnd: number, paymentProvider: string }) => void} onAccept
 */
export default function DepositPolicy({ policy, vnpay, busy, now, onAccept, onBack }) {
  const [amount, setAmount] = useState(policy.suggestedAmountVnd)
  const [picked, setPicked] = useState(null)
  const [agreedVersion, setAgreedVersion] = useState(null)
  const provider = picked ?? (vnpay.enabled ? 'VNPAY' : 'MANUAL')
  const problem = amountError(amount, policy)
  return (
    <div className={styles.stack}>
      <PolicyText policy={policy} />
      {isPastRefund(policy, now) && <Alert showIcon type="warning" title="Giờ hẹn còn dưới 12 giờ nên báo hủy sẽ không được hoàn cọc"
        description="Các trường hợp hoàn cọc khác trong bảng trên vẫn áp dụng." />}
      <Field id="deposit-amount" label="Số tiền cọc" required error={problem}>
        <PriceInput id="deposit-amount" value={amount} disabled={busy} invalid={Boolean(problem)} onChange={setAmount} />
        <small className={styles.hint}>Từ {formatPrice(policy.minAmountVnd)} đến {formatPrice(policy.maxAmountVnd)}. Tiền cọc được trừ vào giá xe.</small>
      </Field>
      <Provider value={provider} vnpay={vnpay} disabled={busy} onChange={setPicked} />
      <Checkbox checked={agreedVersion === policy.version} disabled={busy}
        onChange={(event) => setAgreedVersion(event.target.checked ? policy.version : null)}>
        Tôi đã đọc và đồng ý với chính sách cọc trên
      </Checkbox>
      <div className={styles.actionRow}>
        <Button type="primary" size="large" loading={busy} disabled={!canPay({ policy, agreedVersion, amount })}
          onClick={() => onAccept({ policyVersion: policy.version, amountVnd: amount, paymentProvider: provider })}>
          {provider === 'VNPAY' ? 'Đồng ý và trả qua VNPay' : 'Đồng ý và nhận hướng dẫn trả cọc'}
        </Button>
        <Button size="large" disabled={busy} onClick={onBack}>Quay lại</Button>
      </div>
    </div>
  )
}

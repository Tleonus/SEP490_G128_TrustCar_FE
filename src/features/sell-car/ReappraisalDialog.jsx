import { useState } from 'react'
import { Alert, Input, Modal } from 'antd'
import { priceError } from './fieldRules'
import { Field, PriceInput } from './SellCarCommon'
import { MAX_TEXT_LENGTH, reasonError, reappraisalsLeft } from './sellRequestRules'
import { focusField } from './useLeaveWarning'
import styles from './SellCar.module.css'

const REASON_ID = 'reappraisal-reason'
const PRICE_ID = 'reappraisal-price'

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F117 */
export default function ReappraisalDialog({ request, busy, error, onCancel, onConfirm }) {
  const { reappraisal, desiredPriceVnd } = request
  const [reason, setReason] = useState('')
  const [price, setPrice] = useState(desiredPriceVnd)
  const [errors, setErrors] = useState({})
  const left = reappraisalsLeft(reappraisal)

  function confirm() {
    const wrongReason = reasonError(reason)
    const wrongPrice = priceError(price, 'giá mong muốn')
    setErrors({ [REASON_ID]: wrongReason, [PRICE_ID]: wrongPrice })
    if (wrongReason || wrongPrice) return focusField(wrongReason ? REASON_ID : PRICE_ID)
    return onConfirm({ reason: reason.trim(), desiredPriceVnd: price })
  }

  return (
    <Modal open title="Yêu cầu thẩm định lại" okText="Gửi yêu cầu" cancelText="Đóng" confirmLoading={busy} cancelButtonProps={{ disabled: busy }}
      onCancel={onCancel} onOk={confirm}>
      <div className={styles.stack}>
        <p>Đây là lần {reappraisal.used + 1}/{reappraisal.max}. Gửi xong bạn còn {left - 1} lượt. Showroom trả kết quả mới trong 2–3 ngày làm việc.</p>
        <Field id={REASON_ID} label="Vì sao bạn chưa đồng ý?" required error={errors[REASON_ID]}>
          <Input.TextArea id={REASON_ID} rows={4} maxLength={MAX_TEXT_LENGTH} showCount value={reason} disabled={busy}
            placeholder="Ví dụ: Điểm lốp xe chưa đúng, tôi vừa thay 4 lốp mới tháng trước." status={errors[REASON_ID] ? 'error' : undefined}
            aria-invalid={Boolean(errors[REASON_ID])} onChange={(event) => { setReason(event.target.value); setErrors({}) }} />
        </Field>
        <Field id={PRICE_ID} label="Giá bạn mong muốn" required error={errors[PRICE_ID]}>
          <PriceInput id={PRICE_ID} value={price} disabled={busy} invalid={Boolean(errors[PRICE_ID])} onChange={(value) => { setPrice(value); setErrors({}) }} />
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

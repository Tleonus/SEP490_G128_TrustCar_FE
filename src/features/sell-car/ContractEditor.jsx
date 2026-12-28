import { useState } from 'react'
import { Alert, Button, Input, InputNumber, Modal, Radio } from 'antd'
import { SaveOutlined, SendOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import {
  AT_SHOWROOM, changeTerms, contractCommand, contractFieldId, fieldOf, findContractErrors, hasUnsavedContract, initialContract, LOCATIONS, WITH_CUSTOMER,
} from './contractRules'
import { Field, PriceInput } from './SellCarCommon'
import { focusField, useLeaveWarning } from './useLeaveWarning'
import styles from './Contract.module.css'
import inspection from './Inspection.module.css'
import shared from './SellCar.module.css'

const LEAVE_TEXT = 'Nội dung hợp đồng chưa lưu sẽ mất. Vẫn rời trang?'
const UNITS = { mileage: 'km', durationDays: 'ngày' }

function TermInput({ field, value, error, disabled, onChange }) {
  const { name, label, optional, max, money } = field
  const id = contractFieldId(name)
  const state = { id, size: 'large', disabled, status: error ? 'error' : undefined, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined }
  let control
  if (money) control = <PriceInput id={id} value={value} disabled={disabled} invalid={Boolean(error)} onChange={onChange} />
  else if (max) control = <Input {...state} maxLength={max} value={value} onChange={(event) => onChange(event.target.value)} />
  else control = <InputNumber {...state} className={shared.fullWidth} precision={0} controls={false} suffix={UNITS[name]} inputMode="numeric" value={value} onChange={onChange} />
  return <Field id={id} label={optional ? `${label} (không bắt buộc)` : label} required={!optional} error={error}>{control}</Field>
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F46 */
function Payable({ input, error, disabled, onChange }) {
  const id = contractFieldId('payableVnd')
  if (input.location === WITH_CUSTOMER) {
    return (
      <div className={shared.field}>
        <strong>{fieldOf('payableVnd').label}</strong>
        <p className={styles.amount}>{input.feeVnd ? formatPrice(input.feeVnd) : 'Nhập phí ký gửi trước'}</p>
        <small className={styles.hint}>Khách giữ xe thì nộp đủ phí ký gửi khi ký.</small>
      </div>
    )
  }
  return (
    <Field id={id} label={fieldOf('payableVnd').label} required error={error}>
      <PriceInput id={id} value={input.payableVnd} disabled={disabled} invalid={Boolean(error)} onChange={onChange} />
      <small className={styles.hint}>Xe để tại showroom: từ 5 đến 10 triệu, trừ vào phí ký gửi.</small>
    </Field>
  )
}

/**
 * Soạn điều khoản. Nội dung đang nhập được giữ khi lưu lỗi, mất mạng hoặc hồ sơ được tải lại.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F45
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F47
 */
export default function ContractEditor({ request, busy, disabled, onSave, onSubmit }) {
  const [input, setInput] = useState(() => initialContract(request))
  const [errors, setErrors] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const { version } = request
  const unsaved = hasUnsavedContract(input, request)
  useLeaveWarning(unsaved, LEAVE_TEXT)

  function change(values) {
    setInput((current) => changeTerms(current, values))
    setErrors(null)
  }
  const field = (name) => (
    <TermInput key={name} field={fieldOf(name)} value={input[name]} error={errors?.[name]} disabled={disabled} onChange={(value) => change({ [name]: value })} />
  )

  function check() {
    const found = findContractErrors(input)
    setErrors(found)
    if (found) requestAnimationFrame(() => focusField(found.first))
    else setConfirming(true)
  }

  return (
    <div>
      <div className={styles.groups}>
        <fieldset className={styles.group}>
          <legend>Chủ xe</legend>
          <div className={styles.grid}>{['ownerName', 'ownerPhone'].map(field)}</div>
          <p className={styles.hint}>Số CCCD và địa chỉ viết tay trên bản in, không nhập vào hệ thống.</p>
        </fieldset>
        <fieldset className={styles.group}>
          <legend>Xe ký gửi</legend>
          <div className={styles.grid}>{['make', 'model', 'variant', 'year', 'color', 'mileage', 'plate', 'vin', 'engineNumber'].map(field)}</div>
        </fieldset>
        <fieldset className={styles.group}>
          <legend>Giá, phí và thời hạn</legend>
          <div className={styles.grid}>
            <div className={`${shared.field} ${styles.wide}`} id={contractFieldId('location')} tabIndex={-1}>
              <strong id="contract-location-label">Nơi để xe<span className={shared.required} aria-hidden="true"> *</span></strong>
              <Radio.Group className={inspection.choices} optionType="button" buttonStyle="solid" size="large" options={LOCATIONS} disabled={disabled}
                aria-labelledby="contract-location-label" value={input.location} onChange={(event) => change({ location: event.target.value })} />
              {errors?.location && <small className={shared.errorText}>{errors.location}</small>}
            </div>
            {['minPriceVnd', 'feeVnd'].map(field)}
            {input.location && <Payable input={input} error={errors?.payableVnd} disabled={disabled} onChange={(payableVnd) => change({ payableVnd })} />}
            {field('durationDays')}
            <div className={styles.wide}>
              <Field id={contractFieldId('extraTerms')} label="Điều khoản bổ sung (không bắt buộc)">
                <Input.TextArea id={contractFieldId('extraTerms')} autoSize={{ minRows: 3, maxRows: 10 }} maxLength={fieldOf('extraTerms').max} showCount
                  value={input.extraTerms} disabled={disabled} onChange={(event) => change({ extraTerms: event.target.value })} />
              </Field>
            </div>
          </div>
        </fieldset>
        {errors && <Alert showIcon type="error" title="Còn điều khoản chưa đúng. Xem các ô được đánh dấu." />}
      </div>
      <div className={shared.actions}>
        <span className={styles.saveState} role="status">{unsaved ? 'Có nội dung chưa lưu' : 'Đã lưu nháp'}</span>
        <div className={shared.endActions}>
          <Button icon={<SaveOutlined />} loading={busy === 'saveContract'} disabled={(disabled && busy !== 'saveContract') || !unsaved}
            onClick={() => onSave(contractCommand(input, version))}>Lưu nháp</Button>
          <Button type="primary" icon={<SendOutlined />} loading={busy === 'submitContract'} disabled={disabled && busy !== 'submitContract'}
            onClick={check}>Gửi Manager duyệt</Button>
        </div>
      </div>
      <Modal open={confirming} title="Gửi hợp đồng cho Manager duyệt?" okText="Gửi duyệt" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onSubmit(contractCommand(input, version)) }}>
        <p>Biển số <strong>{input.plate}</strong>, giá bán tối thiểu <strong>{formatPrice(input.minPriceVnd)}</strong>, phí <strong>{formatPrice(input.feeVnd)}</strong>.</p>
        <p>Khách nộp <strong>{formatPrice(input.payableVnd)}</strong> khi ký, {input.location === AT_SHOWROOM ? 'xe để tại showroom' : 'khách giữ xe'}. Trong lúc chờ duyệt, bạn không sửa được.</p>
      </Modal>
    </div>
  )
}

import { useState } from 'react'
import { Button, Input, InputNumber, Radio } from 'antd'
import { formatMileage } from '../../utils/format'
import { contractDifference, fieldsOf, handoverFieldId, toLocalInput } from './handoverRules'
import { Field } from './SellCarCommon'
import styles from './Handover.module.css'
import contract from './Contract.module.css'
import shared from './SellCar.module.css'

function Options({ field, value, error, disabled, onChange }) {
  const id = handoverFieldId(field.name)
  return (
    <div className={shared.field} id={id} tabIndex={-1}>
      <strong id={`${id}-label`}>{field.label}<span className={shared.required} aria-hidden="true"> *</span></strong>
      <Radio.Group className={styles.options} data-count={field.options.length} optionType="button" buttonStyle="solid" size="large" options={field.options}
        aria-labelledby={`${id}-label`} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      {error && <small className={shared.errorText}>{error}</small>}
    </div>
  )
}

/** Hiện ngay khi rời ô, không báo sai trong lúc đang gõ dở. */
function Difference({ name, value, comparison }) {
  const difference = contractDifference(name, value, comparison)
  if (!difference) return null
  const expected = comparison.find(({ field }) => field === name).contract
  return (
    <small className={styles.difference} role="status">
      {difference === 'LOWER' ? `Thấp hơn số km trong hợp đồng (${formatMileage(expected)}). Xem lại đồng hồ.`
        : `Khác hợp đồng: ${expected}. Đọc lại trên xe. Nếu vẫn khác, Manager không duyệt được biên bản này.`}
    </small>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F61 */
function Entry({ field, value, error, comparison, disabled, onChange }) {
  const [typing, setTyping] = useState(false)
  const { name, label, optional, max, long, group } = field
  const id = handoverFieldId(name)
  const state = { id, size: 'large', disabled, status: error ? 'error' : undefined, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined }
  const read = (event) => onChange(event.target.value)
  let control
  if (name === 'receivedAt') {
    control = (
      <div className={styles.moment}>
        <Input {...state} type="datetime-local" value={value} onChange={read} />
        <Button size="large" disabled={disabled} onClick={() => onChange(toLocalInput(Date.now()))}>Bây giờ</Button>
      </div>
    )
  } else if (long) control = <Input.TextArea {...state} autoSize={{ minRows: 3, maxRows: 10 }} maxLength={max} showCount value={value} onChange={read} />
  else if (max) control = <Input {...state} maxLength={max} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={value} onChange={read} />
  else control = <InputNumber {...state} className={shared.fullWidth} min={0} precision={0} controls={false} suffix="km" inputMode="numeric" value={value} onChange={onChange} />
  function leave() {
    setTyping(false)
    if (field.clean && field.clean(value) !== value) onChange(field.clean(value))
  }
  return (
    <div onFocus={() => setTyping(true)} onBlur={leave} className={long ? styles.long : undefined}>
      <Field id={id} label={optional ? `${label} (không bắt buộc)` : label} required={!optional} error={error}>
        {control}
        {group === 'car' && !typing && <Difference name={name} value={value} comparison={comparison} />}
      </Field>
    </div>
  )
}

const GROUPS = [
  { id: 'time', title: 'Thời điểm' },
  { id: 'car', title: 'Đọc trên xe', hint: 'Đọc trực tiếp trên xe rồi nhập, không chép từ hợp đồng hay giấy tờ.' },
  { id: 'items', title: 'Chìa khóa, nhiên liệu và giấy tờ' },
  { id: 'notes', title: 'Tình trạng' },
]

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F60 */
export default function HandoverFields({ input, errors, comparison, disabled, onChange }) {
  return GROUPS.map(({ id, title, hint }) => (
    <fieldset key={id} className={contract.group}>
      <legend>{title}</legend>
      {hint && <p className={`${contract.hint} ${styles.groupHint}`}>{hint}</p>}
      <div className={contract.grid}>
        {fieldsOf(id).map((field) => {
          const props = { field, value: input[field.name], error: errors?.[field.name], disabled, onChange: (value) => onChange({ [field.name]: value }) }
          return field.options ? <Options key={field.name} {...props} /> : <Entry key={field.name} {...props} comparison={comparison} />
        })}
      </div>
    </fieldset>
  ))
}

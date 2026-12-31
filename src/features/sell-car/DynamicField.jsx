import { Input, InputNumber, Radio, Select } from 'antd'
import { GROUP, inputIdOf, missingText, YEAR, yearOptions } from './assessmentRules'
import ChoiceOrText from './ChoiceOrText'
import { Field } from './SellCarCommon'
import live from './LiveSellCar.module.css'
import styles from './AssessmentForm.module.css'

const LONG_TEXT = 200

/**
 * Ô nhập theo kiểu của trường: chọn, số, chữ, hoặc chữ có gợi ý.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F89
 */
export function FieldControl({ id, field, value, disabled, error, onChange }) {
  const invalid = Boolean(error)
  const a11y = invalid ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {}
  const { config = {} } = field
  const change = (next) => onChange(field.id, next)

  // Năm chỉ chọn từ danh sách; gõ số trong ô chỉ để tìm nhanh.
  if (field.id === YEAR) {
    return <Select id={id} {...a11y} size="large" className={styles.wide} showSearch virtual={false} value={value ?? undefined} disabled={disabled}
      status={invalid ? 'error' : undefined} placeholder="Chọn năm" notFoundContent="Không có năm này"
      options={yearOptions(config).map((year) => ({ value: year, label: String(year) }))} onChange={change} />
  }
  if (config.suggestions) {
    return <ChoiceOrText id={id} field={field} options={config.suggestions} value={value} disabled={disabled} invalid={invalid}
      placeholder={`Chọn ${field.label.toLowerCase()}`} onChange={change} />
  }
  if (field.type === 'SINGLE_CHOICE') {
    const options = (config.options ?? []).map((option) => ({ value: option.id, label: option.label }))
    // Câu tự chọn dùng danh sách để khách bỏ chọn lại được.
    if (field.group === GROUP.VEHICLE && !field.required) {
      return <Select id={id} {...a11y} size="large" className={styles.wide} allowClear value={value ?? undefined} disabled={disabled}
        placeholder="Chọn" options={options} onChange={(next) => change(next ?? null)} />
    }
    return <Radio.Group id={id} {...a11y} className={styles.chips} optionType="button" aria-label={field.label} value={value ?? undefined}
      disabled={disabled} options={options} onChange={(event) => change(event.target.value)} />
  }
  if (field.type === 'NUMBER') {
    return <InputNumber id={id} {...a11y} size="large" className={styles.wide} value={value ?? null} min={config.min} max={config.max}
      precision={config.integer ? 0 : undefined} disabled={disabled} suffix={config.unit} controls={false} onChange={change} />
  }
  if (config.maxLength > LONG_TEXT) {
    return <Input.TextArea id={id} {...a11y} className={styles.longText} value={value ?? ''} maxLength={config.maxLength} showCount autoSize={{ minRows: 2, maxRows: 8 }}
      disabled={disabled} onChange={(event) => change(event.target.value)} />
  }
  return <Input id={id} {...a11y} size="large" value={value ?? ''} maxLength={config.maxLength} disabled={disabled}
    onChange={(event) => change(event.target.value)} />
}

/** Một trường kèm nhãn và lỗi; `children` thay ô nhập mặc định. */
export function FormField({ field, label = field.label, value, disabled, missing, wide = false, onChange, children }) {
  const id = inputIdOf(field)
  const error = missing ? missingText(field) : ''
  return (
    <div className={`${live.fieldCell} ${wide ? styles.full : ''}`} data-field={field.id} data-type={field.type}>
      <Field id={id} label={label} required={field.required} error={error}>
        {children ?? <FieldControl id={id} field={field} value={value} disabled={disabled} error={error} onChange={onChange} />}
      </Field>
    </div>
  )
}

export function FieldGrid({ fields, answers, missing, disabled, onChange, className }) {
  return (
    <div className={className}>
      {fields.map((field) => (
        <FormField key={field.id} field={field} value={answers[field.id]} disabled={disabled} missing={missing.includes(field.id)}
          wide={field.config?.maxLength > LONG_TEXT} onChange={onChange} />
      ))}
    </div>
  )
}

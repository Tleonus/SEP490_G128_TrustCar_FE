import { useState } from 'react'
import { Input, InputNumber, Select } from 'antd'
import { isBlank, matchOption } from './assessmentRules'
import styles from './AssessmentForm.module.css'

const OTHER = '__other__'

/**
 * Chọn từ danh sách, hoặc chọn "Khác" để tự nhập. Danh sách trống thì hiện thẳng ô nhập.
 * `blocked`: chưa chọn ô phía trước nên chưa có danh sách.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F78
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F79
 */
export default function ChoiceOrText({ id, field, options, value, loading = false, blocked = false, disabled, placeholder, invalid, onChange }) {
  const [typing, setTyping] = useState(false)
  const [search, setSearch] = useState('')
  const picked = matchOption(options, value)
  const other = typing || (!loading && !isBlank(value) && picked === undefined)
  const onlyText = !loading && !blocked && options.length === 0
  const a11y = invalid ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {}

  /** Khách tìm không thấy rồi chọn "Khác" thì giữ luôn chữ vừa gõ. */
  function typedSearch() {
    const text = search.trim()
    if (!text) return null
    if (field.type !== 'NUMBER') return text.slice(0, field.config?.maxLength)
    return /^\d+$/.test(text) ? Number(text) : null
  }

  function pick(next) {
    setTyping(next === OTHER)
    setSearch('')
    onChange(next === OTHER ? typedSearch() : next ?? null)
  }

  function type(next) {
    setTyping(true)
    onChange(next)
  }

  function leave() {
    const same = matchOption(options, value)
    if (same === undefined) return
    setTyping(false)
    if (same !== value) onChange(same)
  }

  const typed = {
    size: 'large', disabled, onBlur: leave, status: invalid ? 'error' : undefined, ...a11y,
    ...(onlyText ? { id } : { id: `${id}-other`, 'aria-label': `${field.label} khác`, autoFocus: typing && isBlank(value) }),
  }
  return (
    <div className={styles.choice}>
      {!onlyText && <Select id={id} size="large" className={styles.wide} loading={loading} disabled={disabled || blocked} placeholder={placeholder}
        listHeight={400} virtual={false} allowClear={!field.required} status={invalid ? 'error' : undefined} {...a11y}
        showSearch={{
          onSearch: (text) => text && setSearch(text),
          filterOption: (text, option) => option.value === OTHER || option.label.toLowerCase().includes(text.trim().toLowerCase()),
        }}
        onOpenChange={(open) => open && setSearch('')} notFoundContent={null}
        value={other ? OTHER : picked ?? value ?? undefined} onChange={pick}
        options={[...options.map((option) => ({ value: option, label: String(option) })), { value: OTHER, label: 'Khác' }]} />}
      {(onlyText || other) && (field.type === 'NUMBER'
        ? <InputNumber {...typed} className={styles.wide} min={field.config?.min} max={field.config?.max} precision={0} controls={false}
          placeholder={`Nhập ${field.label.toLowerCase()}`} value={value ?? null} onChange={type} />
        : <Input {...typed} maxLength={field.config?.maxLength} placeholder={`Nhập ${field.label.toLowerCase()}`} value={value ?? ''}
          onChange={(event) => type(event.target.value)} />)}
    </div>
  )
}

import { useId } from 'react'
import { Input, InputNumber, Select, Tag } from 'antd'
import { RESULT_LABELS } from '../data/inspectionForm'
import PhotoUploader from './PhotoUploader'
import styles from '../styles/InspectionDetailPage.module.css'

export default function InspectionQuestion({ question, value, onChange, disabled, uploadEvidence, issues }) {
  const id = useId()
  const { config, type, label, required } = question
  const issue = issues?.[0]
  const control = { id, disabled, 'aria-required': required || undefined, 'aria-invalid': issue ? true : undefined }
  const optionLabel = (option) => option.result ? option.label + ' (' + RESULT_LABELS[option.result] + ')' : option.label

  return (
    <div className={styles.question} role={type === 'IMAGE' ? 'group' : undefined} aria-labelledby={type === 'IMAGE' ? id : undefined}>
      {type === 'IMAGE' ? <div id={id} className={styles.fieldLabel}>{label}{required && ' *'}</div> :
        <label htmlFor={id} className={styles.fieldLabel}>{label}{required && ' *'}</label>}
      {type === 'TEXT' && (
        <Input.TextArea {...control} rows={2} value={value ?? ''} maxLength={config.maxLength} onChange={(event) => onChange(event.target.value)} />
      )}
      {type === 'NUMBER' && (
        <InputNumber {...control} value={value ?? null} min={config.min} max={config.max}
          precision={config.integer ? 0 : undefined} suffix={config.unit} onChange={onChange} className={styles.fieldControl} />
      )}
      {type === 'SINGLE_CHOICE' && (
        <Select {...control} value={value ?? undefined} allowClear={!disabled} placeholder="Chọn đáp án"
          options={config.options.map((option) => ({ value: option.id, label: optionLabel(option) }))}
          onChange={onChange} className={styles.fieldControl} />
      )}
      {type === 'IMAGE' && (
        <PhotoUploader photos={value || []} max={config.maxCount} disabled={disabled} uploadEvidence={uploadEvidence}
          label={'Thêm ảnh: ' + label} compact
          onAdd={(url) => onChange((current) => [...(current || []), url].slice(0, config.maxCount))}
          onRemove={(index) => onChange((current) => (current || []).filter((_, i) => i !== index))} />
      )}
      {type === 'IMAGE' && config.minCount > 0 && <Tag>Ít nhất {config.minCount} ảnh</Tag>}
      {issue && <p className={styles.fieldErrorInline}>{issue.message}</p>}
    </div>
  )
}

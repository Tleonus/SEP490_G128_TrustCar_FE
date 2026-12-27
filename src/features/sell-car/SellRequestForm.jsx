import { useCallback, useRef, useState } from 'react'
import { Alert, Button, Input, Skeleton } from 'antd'
import { ArrowLeftOutlined, CalculatorOutlined, PhoneOutlined, SendOutlined } from '@ant-design/icons'
import { Field, PriceInput, Section } from './SellCarCommon'
import { liveValuationApi } from './liveValuationApi'
import { customerSellRequestApi } from './sellRequestApi'
import { errorCode, isContactPhone, sellRequestErrorText, submissionFor } from './sellRequestRules'
import { useLoad } from './useLoad'
import styles from './SellCar.module.css'

const newId = () => globalThis.crypto?.randomUUID?.() || `ref-${Date.now()}-${Math.random().toString(16).slice(2)}`

function isEmpty(field, value) {
  if (field.type === 'IMAGE') return !Array.isArray(value) || value.length < Math.max(field.config?.minCount || 0, 1)
  return value == null || (typeof value === 'string' && !value.trim())
}

/** Phiếu chưa đủ điều kiện định giá vẫn gửi được; nhân viên sẽ tự nhập giá. */
const pricingFieldsOf = (form) => (
  !form || (form.status === 'BLOCKED' && form.reason !== 'VALUATION_INPUT_REQUIRED') ? [] : form.fields ?? []
)

/**
 * Bổ sung thông tin định giá, liên hệ rồi gửi hồ sơ. Khách không thấy giá ở bước này.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F01
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F03
 */
export default function SellRequestForm({ assessmentId, defaultPhone, renderFields, onBack, onSubmitted, onTrack }) {
  const loadForm = useCallback(() => liveValuationApi.getValuationForm(assessmentId), [assessmentId])
  const { loading, data: form, error: formError, reload } = useLoad(loadForm)
  const [changes, setChanges] = useState({})
  const [phone, setPhone] = useState(defaultPhone || '')
  const [desiredPriceVnd, setDesiredPriceVnd] = useState(null)
  const [missing, setMissing] = useState([])
  const [phoneError, setPhoneError] = useState('')
  const [uploading, setUploading] = useState('')
  const [uploadError, setUploadError] = useState(null)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState(null)
  const submission = useRef(null)
  const estimate = useRef(null)
  const fields = pricingFieldsOf(form)
  const answers = { ...(form?.answers ?? {}), ...changes }
  const waiting = sending || Boolean(uploading)

  function change(fieldId, value) {
    setChanges((current) => ({ ...current, [fieldId]: value }))
    setMissing((current) => current.filter((id) => id !== fieldId))
  }

  async function upload(field, files) {
    const saved = []
    setUploading(field.id)
    setUploadError(null)
    try {
      for (const file of files) saved.push((await liveValuationApi.uploadEvidence(assessmentId, field.id, file)).id)
    } catch {
      setUploadError({ id: field.id, message: 'Không thể tải hết ảnh đã chọn. Vui lòng thử lại.' })
    } finally {
      if (saved.length) change(field.id, [...(Array.isArray(answers[field.id]) ? answers[field.id] : []), ...saved])
      setUploading('')
    }
    return saved
  }

  /** Giá chỉ để gợi ý cho nhân viên, nên lỗi định giá không chặn việc gửi hồ sơ. */
  async function prepareSuggestion() {
    if (!fields.length) return
    const values = Object.fromEntries(fields.filter(({ id }) => id in answers).map(({ id }) => [id, answers[id] === '' ? null : answers[id]]))
    estimate.current = submissionFor(estimate.current, values, newId)
    try {
      await liveValuationApi.estimate(assessmentId, estimate.current.requestRef, values, form.priceType)
    } catch { /* Hồ sơ vẫn được gửi, nhân viên thấy "không có giá gợi ý". */ }
  }

  async function submit() {
    const missingIds = fields.filter((field) => field.required && isEmpty(field, answers[field.id])).map(({ id }) => id)
    setMissing(missingIds)
    setPhoneError(isContactPhone(phone) ? '' : 'Nhập số điện thoại Việt Nam gồm 10 chữ số.')
    setFailure(null)
    if (missingIds.length || !isContactPhone(phone)) return
    setSending(true)
    try {
      await prepareSuggestion()
      const content = { assessmentId, contactPhone: phone.trim(), desiredPriceVnd }
      submission.current = submissionFor(submission.current, content, newId)
      onSubmitted(await customerSellRequestApi.submit({ ...content, requestRef: submission.current.requestRef }))
    } catch (error) {
      if (errorCode(error) === 'SELL_REQUEST_REFERENCE_CONFLICT') submission.current = null
      setFailure(error)
      setSending(false)
    }
  }

  if (loading && !form) return <Section title="Đang mở thông tin định giá"><Skeleton active /></Section>
  return (
    <div className={styles.stack}>
      {formError && <Alert showIcon type="warning" title="Chưa mở được thông tin định giá"
        description="Bạn vẫn có thể gửi hồ sơ. Nhân viên sẽ xem giá trực tiếp."
        action={<Button size="small" onClick={reload} disabled={waiting}>Thử lại</Button>} />}
      {fields.length > 0 && <Section title="Thông tin định giá" icon={<CalculatorOutlined />}
        description="Kiểm tra đúng tên dòng xe. Nếu biết phiên bản, nhập riêng tên phiên bản, ví dụ 1.8V.">
        {renderFields(fields, answers, { onChange: change, onUpload: upload, uploading, uploadError, missing, disabled: waiting })}
      </Section>}
      <Section title="Thông tin liên hệ" icon={<PhoneOutlined />} description="Showroom chỉ dùng số này để trao đổi về hồ sơ bán xe.">
        <div className={styles.fieldGrid}>
          <Field id="sell-request-phone" label="Số điện thoại" required error={phoneError}>
            <Input id="sell-request-phone" size="large" type="tel" autoComplete="tel" maxLength={20} value={phone} disabled={waiting}
              aria-invalid={Boolean(phoneError)} aria-describedby={phoneError ? 'sell-request-phone-error' : undefined}
              onChange={(event) => { setPhone(event.target.value); setPhoneError('') }} />
          </Field>
          <Field id="sell-request-price" label="Giá mong muốn (không bắt buộc)">
            <PriceInput id="sell-request-price" value={desiredPriceVnd} disabled={waiting} onChange={setDesiredPriceVnd} />
          </Field>
        </div>
      </Section>
      {missing.length > 0 && <Alert showIcon type="error" title="Bổ sung thông tin còn thiếu trước khi gửi hồ sơ." />}
      {failure && <Alert showIcon type="error" title={sellRequestErrorText(failure)}
        action={errorCode(failure) === 'SELL_REQUEST_ALREADY_OPEN' && <Button size="small" onClick={onTrack}>Theo dõi hồ sơ</Button>} />}
      <div className={styles.actions}>
        <Button size="large" icon={<ArrowLeftOutlined />} disabled={waiting} onClick={onBack}>Kết quả kiểm định</Button>
        <Button size="large" type="primary" icon={<SendOutlined />} loading={sending} disabled={waiting && !sending} onClick={submit}>
          {sending ? 'Đang gửi hồ sơ' : failure ? 'Gửi lại' : 'Gửi hồ sơ cho showroom'}
        </Button>
      </div>
    </div>
  )
}

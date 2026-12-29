import { useState } from 'react'
import { ArrowLeftOutlined, SendOutlined, TagOutlined } from '@ant-design/icons'
import { Alert, Button, Input } from 'antd'
import AppraisalRules from './AppraisalRules'
import AssessmentSummary, { SubmittedAnswers } from './AssessmentAnswers'
import { priceError } from './fieldRules'
import { photosRequiredBy } from './photoRules'
import { Field, PhotosRequiredAlert, PriceInput, Section } from './SellCarCommon'
import { errorCode, isContactPhone, sellRequestErrorText } from './sellRequestRules'
import { focusField } from './useLeaveWarning'
import common from './SellCar.module.css'
import styles from './SellWizard.module.css'

const PRICE_ID = 'sell-request-price'
const PHONE_ID = 'sell-request-phone'

function errorsOf({ desiredPriceVnd, contactPhone }) {
  const price = priceError(desiredPriceVnd, 'giá mong muốn')
  const phone = isContactPhone(contactPhone) ? '' : 'Nhập số điện thoại Việt Nam gồm 10 chữ số.'
  return { ...(price && { [PRICE_ID]: price }), ...(phone && { [PHONE_ID]: phone }) }
}

/**
 * Bước cuối: giá mong muốn, số điện thoại, xem lại, quy tắc và gửi trong một lần bấm.
 * `contact` giữ giá trị ở ngoài bước này, nên quay lại sửa bước khác không mất.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F01
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F108
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F110
 */
export default function ReviewAndSend({ draft, contact, busy, waiting, label, onSend, onBack, onTrack, onRestart }) {
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState(null)
  const { template, form, assessmentId, submitted } = draft
  const { values, change } = contact

  function edit(id, changes) {
    change(changes)
    setErrors((current) => ({ ...current, [id]: '' }))
  }

  async function send() {
    const found = errorsOf(values)
    setErrors(found)
    setFailure(null)
    const [first] = Object.keys(found)
    if (first) return focusField(first)
    return setFailure(await onSend({ ...values, contactPhone: values.contactPhone.trim() }))
  }

  return (
    <>
      <Section title="Giá và liên hệ" icon={<TagOutlined />} description="Showroom xem giá này khi thẩm định và chỉ gọi số này về hồ sơ bán xe.">
        <div className={common.fieldGrid}>
          <Field id={PRICE_ID} label="Giá bạn mong muốn" required error={errors[PRICE_ID]}>
            <PriceInput id={PRICE_ID} value={values.desiredPriceVnd} disabled={busy} invalid={Boolean(errors[PRICE_ID])}
              onChange={(desiredPriceVnd) => edit(PRICE_ID, { desiredPriceVnd })} />
          </Field>
          <Field id={PHONE_ID} label="Số điện thoại" required error={errors[PHONE_ID]}>
            <Input id={PHONE_ID} size="large" type="tel" autoComplete="tel" maxLength={20} value={values.contactPhone} disabled={busy}
              status={errors[PHONE_ID] ? 'error' : undefined} aria-invalid={Boolean(errors[PHONE_ID])}
              aria-describedby={errors[PHONE_ID] ? `${PHONE_ID}-error` : undefined} onChange={(event) => edit(PHONE_ID, { contactPhone: event.target.value })} />
          </Field>
        </div>
      </Section>
      {submitted ? <AssessmentSummary assessment={submitted} assessmentId={assessmentId} template={template} answers={form.answers} waiting={waiting} onRestart={onRestart} />
        : <SubmittedAnswers fields={template.fields} answers={form.answers} assessmentId={assessmentId} />}
      <AppraisalRules />
      {photosRequiredBy(failure) && <PhotosRequiredAlert waiting={waiting} onRestart={onRestart} />}
      {failure && !photosRequiredBy(failure) && <Alert showIcon type="error" title={sellRequestErrorText(failure)}
        action={errorCode(failure) === 'SELL_REQUEST_ALREADY_OPEN' && <Button size="small" onClick={onTrack}>Xem hồ sơ đã gửi</Button>} />}
      <div className={styles.nav}>
        {onBack ? <Button size="large" icon={<ArrowLeftOutlined />} disabled={waiting} onClick={onBack}>Quay lại</Button> : <span />}
        <Button size="large" type="primary" icon={<SendOutlined />} loading={busy} disabled={waiting && !busy} onClick={send}>
          {busy ? 'Đang gửi hồ sơ' : failure ? 'Gửi lại' : label}
        </Button>
      </div>
    </>
  )
}

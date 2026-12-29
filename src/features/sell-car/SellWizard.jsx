import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeftOutlined, ArrowRightOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { Alert, Button } from 'antd'
import { missingIds, rejectedIds } from './assessmentRules'
import { photosRequiredBy } from './photoRules'
import PhotoSection from './PhotoSection'
import ReviewAndSend from './ReviewAndSend'
import SelfAssessmentSection from './SelfAssessmentSection'
import { errorCode } from './sellRequestRules'
import { usePhotoUploads } from './usePhotoUploads'
import VehicleSection from './VehicleSection'
import WizardProgress from './WizardProgress'
import { canSkip, firstOpenStep, missingOfStep, STEP, stepIndexOf, STEPS } from './wizardSteps'
import common from './SellCar.module.css'
import styles from './SellWizard.module.css'

const LAST = STEPS.length - 1
const TOUCH = '(pointer: coarse)'
function watchTouch(onChange) {
  const query = window.matchMedia(TOUCH)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
const errorText = (error) => error?.response?.data?.message || 'Không thể kết nối dịch vụ. Thông tin đang nhập vẫn được giữ lại.'

/** Đưa con trỏ tới mục đầu tiên bị báo lỗi, sau khi bước chứa mục đó đã hiện. */
function useFocus(content, target, busy) {
  useEffect(() => {
    if (!target || busy) return
    if (!target.ids) {
      content.current?.scrollIntoView({ block: 'start' })
      content.current?.focus({ preventScroll: true })
      return
    }
    const first = Array.from(content.current?.querySelectorAll('[data-field]') ?? []).find(({ dataset }) => target.ids.includes(dataset.field))
    first?.scrollIntoView({ block: 'center' })
    const control = first?.matches('[tabindex]') ? first : first?.querySelector('input, textarea, button')
    control?.focus({ preventScroll: true })
  }, [content, target, busy])
}

/**
 * Bảy bước gửi hồ sơ, mỗi lần một bước. Sang bước sau thì chỉ kiểm tra bước hiện tại và lưu nháp.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F104
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F105
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F106
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F107
 */
export default function SellWizard({ draft, contact, send, sendLabel, onSent, onTrack, onRestart, onClaimed, onBusyChange }) {
  const { template, form, assessmentId, submitted } = draft
  const { answers, opened } = form
  const fields = template?.fields ?? []
  const resume = submitted ? LAST : firstOpenStep(fields, answers)
  const [step, setStep] = useState(resume)
  const [reached, setReached] = useState(resume)
  const [busy, setBusy] = useState('')
  const [sendingPhotos, setSendingPhotos] = useState(false)
  const [error, setError] = useState('')
  const [target, setTarget] = useState(null)
  const content = useRef(null)
  const touch = useSyncExternalStore(watchTouch, () => window.matchMedia(TOUCH).matches)
  const uploads = usePhotoUploads({
    ensureDraft: draft.ensureSaved, onAdded: form.addPhoto, onRemoved: form.removePhoto, onBusyChange: setSendingPhotos,
  })
  const waiting = Boolean(busy || sendingPhotos)
  const { id: stepId } = STEPS[step]
  const locked = Boolean(submitted)
  const skippable = canSkip(step, fields, answers, opened)

  useFocus(content, target, busy)
  useEffect(() => { onBusyChange?.(waiting) }, [onBusyChange, waiting])

  function go(next) {
    setError('')
    setStep(next)
    setReached((current) => Math.max(current, next))
    setTarget({ at: next })
  }

  /** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F28 */
  function showMissing(ids) {
    form.setMissing(ids)
    const owner = stepIndexOf(ids[0], fields, answers)
    if (owner !== -1 && owner !== step) setStep(owner)
    setError('Hoàn thiện các mục được đánh dấu trước khi tiếp tục.')
    setTarget({ ids })
  }

  /** Lỗi ở một trường thì chỉ đúng trường đó, còn lại báo chung ở đầu bước. */
  function showFailure(failure) {
    const rejected = photosRequiredBy(failure) ?? rejectedIds(failure, fields)
    if (rejected.length) showMissing(rejected)
    else setError(errorText(failure))
  }

  async function work(name, action) {
    setBusy(name)
    setError('')
    try {
      await action()
    } finally {
      setBusy('')
    }
  }

  const leave = (next) => work('save', async () => {
    try {
      await draft.save()
      go(next)
    } catch (failure) {
      showFailure(failure)
    }
  })

  function proceed() {
    const missing = missingOfStep(stepId, fields, answers, opened)
    form.setMissing(missing)
    if (missing.length) return showMissing(missing)
    return leave(step + 1)
  }

  /** Lùi lại thì đi ngay, nội dung vẫn giữ trên màn hình; tiến lên thì các bước trước đó phải đủ. */
  function select(next) {
    if (next < step) return go(next)
    const missing = missingIds(fields, answers, opened).filter((id) => stepIndexOf(id, fields, answers) < next)
    return missing.length ? showMissing(missing) : leave(next)
  }

  /** Lỗi của phần gửi hồ sơ do bước cuối hiển thị; lỗi của phiếu thì đưa về đúng bước. */
  async function sendAll(values) {
    let failure = null
    await work('send', async () => {
      const missing = locked ? [] : missingIds(fields, answers, opened)
      if (missing.length) return showMissing(missing)
      try {
        await draft.submit()
      } catch (reason) {
        if (errorCode(reason) === 'SELL_REQUEST_ALREADY_CLAIMED') return onClaimed?.(reason)
        return showFailure(reason)
      }
      try {
        onSent(await send({ ...values, assessmentId: await draft.ensureSaved() }))
      } catch (reason) {
        if (errorCode(reason) === 'SELL_REQUEST_ALREADY_CLAIMED') onClaimed(reason)
        else failure = reason
      }
      return undefined
    })
    return failure
  }

  return (
    <div className={styles.wizard}>
      <WizardProgress step={step} reached={locked ? LAST : reached} disabled={waiting || locked} onSelect={select} />
      <div ref={content} className={`${common.stack} ${styles.stage}`} tabIndex={-1} aria-busy={waiting}>
        {error && <Alert showIcon type="error" title={error} />}
        {stepId === STEP.VEHICLE && <VehicleSection part="main" fields={fields} form={form} disabled={Boolean(busy)} />}
        {stepId === STEP.DETAILS && <VehicleSection part="more" fields={fields} form={form} disabled={Boolean(busy)} />}
        {stepId === STEP.OPINION && <SelfAssessmentSection fields={fields} onsite={(template.criteria ?? []).filter(({ onsite }) => onsite)}
          form={form} disabled={Boolean(busy)} />}
        {[STEP.OUTSIDE, STEP.INSIDE, STEP.EXTRA].includes(stepId) && <PhotoSection key={stepId} stepId={stepId} fields={fields} form={form} uploads={uploads}
          assessmentId={assessmentId} disabled={Boolean(busy)} touch={touch} />}
        {stepId === STEP.SEND && <ReviewAndSend draft={draft} contact={contact} busy={busy === 'send'} waiting={waiting} label={sendLabel}
          onSend={sendAll} onBack={locked ? null : () => go(step - 1)} onTrack={onTrack} onRestart={onRestart} />}
        {stepId !== STEP.SEND && <div className={styles.nav}>
          {step > 0 ? <Button size="large" icon={<ArrowLeftOutlined />} disabled={waiting} onClick={() => go(step - 1)}>Quay lại</Button> : <span />}
          <Button size="large" type={skippable ? 'default' : 'primary'} icon={<ArrowRightOutlined />} iconPlacement="end" loading={busy === 'save'} disabled={waiting && busy !== 'save'} onClick={proceed}>
            {sendingPhotos ? 'Đang gửi ảnh' : skippable ? 'Bỏ qua' : 'Tiếp tục'}
          </Button>
        </div>}
      </div>
      <p className={styles.private}><SafetyCertificateOutlined aria-hidden="true" /> Phiếu được lưu nháp mỗi khi bạn sang bước khác. Chỉ bạn và nhân viên showroom xem được.</p>
    </div>
  )
}

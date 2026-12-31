import { useCallback, useEffect, useState } from 'react'
import { submissionFor } from '../sell-car/sellRequestRules'
import { useLoad } from '../sell-car/useLoad'
import { fetchMyVisits } from '../test-drive-booking/api/appointmentApi'
import { useRunOnce } from '../test-drive-booking/hooks/useRunOnce'
import { useSlotChoice } from '../test-drive-booking/hooks/useSlotChoice'
import { useSlots } from '../test-drive-booking/hooks/useSlots'
import { classifyAppointmentError } from '../test-drive-booking/utils/appointmentErrors'
import { fetchProfile } from '../user-profile-settings/api/profileApi'
import { customerPurchaseApi } from './purchaseApi'
import { errorCode, openVisitFor, purchaseErrorText, purchaseFormErrors } from './purchaseRules'

const newId = () => globalThis.crypto?.randomUUID?.() || `ref-${Date.now()}-${Math.random().toString(16).slice(2)}`
const EMPTY = { contactPhone: '', paymentPlan: 'UNDECIDED', desiredPriceVnd: null, note: '' }
const ERROR_LINKS = {
  PURCHASE_ALREADY_OPEN: { to: '/don-mua', label: 'Xem đơn mua của tôi' },
  PURCHASE_REFERENCE_CONFLICT: { to: '/don-mua', label: 'Xem đơn mua của tôi' },
  APPOINTMENT_LIMIT_REACHED: { to: '/lich-hen', label: 'Xem lịch hẹn của tôi' },
  APPOINTMENT_DUPLICATE: { to: '/lich-hen', label: 'Xem lịch hẹn của tôi' },
  PROFILE_INCOMPLETE: { to: '/hoan-tat-ho-so', label: 'Bổ sung hồ sơ' },
}

/** Hồ sơ và lịch sẵn có chỉ để điền trước: tải lỗi thì khách tự nhập, backend vẫn kiểm tra. */
async function loadStart(signal) {
  const [profile, ...visits] = await Promise.all([
    fetchProfile(signal).catch(() => null),
    ...['PENDING', 'CONFIRMED'].map((status) => fetchMyVisits({ status, limit: 10 }, signal).catch(() => ({ items: [] }))),
  ])
  return { profile, visits: visits.flatMap(({ items }) => items), at: Date.now() }
}

/**
 * Trạng thái biểu mẫu mua xe. Gửi lại cùng nội dung sau lỗi mạng thì dùng lại mã gửi cũ, nên không tạo hai đơn.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F02
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F03
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F04
 * @param {{ id: string, title: string }} car
 * @param {(request: object) => void} onSent
 */
export function usePurchaseForm(car, onSent) {
  const { loading, data: start } = useLoad(useCallback(({ signal }) => loadStart(signal), []))
  const [values, setValues] = useState(EMPTY)
  const [touchedPhone, setTouchedPhone] = useState(false)
  const [submission, setSubmission] = useState(null)
  const [checked, setChecked] = useState(false)
  const [problem, setProblem] = useState(null)
  const { busy, run } = useRunOnce()

  const visit = start ? openVisitFor(start.visits, car.id, start.at) : null
  const slots = useSlots([car.id], !loading && !visit)
  const choice = useSlotChoice(slots)
  const phone = touchedPhone ? values.contactPhone : start?.profile?.phone ?? ''
  const form = { ...values, contactPhone: phone }
  const errors = checked ? purchaseFormErrors(form, { hasSlot: Boolean(visit || choice.validStart) }) : {}

  useEffect(() => { setProblem(null) }, [choice.validStart]) // eslint-disable-line react-hooks/set-state-in-effect -- đổi khung giờ thì lỗi cũ hết đúng

  function change(changes) {
    if ('contactPhone' in changes) setTouchedPhone(true)
    setValues((current) => ({ ...current, ...changes }))
  }

  function fail(error) {
    const code = errorCode(error)
    setProblem({ text: purchaseErrorText(error), link: ERROR_LINKS[code] })
    if (code?.startsWith('APPOINTMENT_') && classifyAppointmentError(error).reload === 'slots') slots.reload()
  }

  const submit = () => run(async () => {
    setChecked(true)
    setProblem(null)
    if (Object.keys(purchaseFormErrors(form, { hasSlot: Boolean(visit || choice.validStart) })).length) {
      setProblem({ text: 'Hãy kiểm tra các ô được đánh dấu đỏ.' })
      return
    }
    const content = {
      carId: car.id, contactPhone: phone, paymentPlan: form.paymentPlan, desiredPriceVnd: form.desiredPriceVnd || null,
      note: form.note.trim(), scheduledAt: visit ? null : choice.validStart,
    }
    const next = submissionFor(submission, content, newId)
    setSubmission(next)
    try {
      onSent(await customerPurchaseApi.submit({ ...content, requestRef: next.requestRef }))
    } catch (error) {
      fail(error)
    }
  })

  return { loading, profile: start?.profile ?? null, visit, slots, choice, form, errors, problem, busy, change, submit }
}

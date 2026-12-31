import { criteriaOf, GROUP, isBlank, isOpen, missingIds, placesOf, vehicleGroups } from './assessmentRules'

/** Bảy bước của phiếu bán xe: trường nào thuộc bước nào, bước nào còn thiếu. Hàm thuần, không gọi API. */

export const STEP = Object.freeze({
  VEHICLE: 'vehicle', DETAILS: 'details', OPINION: 'opinion', OUTSIDE: 'outside', INSIDE: 'inside', EXTRA: 'extra', SEND: 'send',
})

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F104 */
export const STEPS = Object.freeze([
  { id: STEP.VEHICLE, label: 'Thông tin xe' },
  { id: STEP.DETAILS, label: 'Chi tiết thêm', optional: true },
  { id: STEP.OPINION, label: 'Ý kiến của bạn', optional: true },
  { id: STEP.OUTSIDE, label: 'Ảnh ngoài xe' },
  { id: STEP.INSIDE, label: 'Ảnh trong xe' },
  { id: STEP.EXTRA, label: 'Ảnh gửi thêm', optional: true },
  { id: STEP.SEND, label: 'Xem lại và gửi' },
])
const LAST = STEPS.length - 1

const OUTSIDE_PHOTOS = new Set(['photo_front', 'photo_rear', 'photo_left', 'photo_right', 'photo_engine_bay'])
const OPINIONS = new Set([GROUP.SELF, GROUP.SELF_OTHER])

/** Mục ảnh bắt buộc mà bản này chưa biết thì vẫn hiện ở bước ảnh trong xe, để khách không bị kẹt. */
function photoStep({ id, group, required }) {
  if (group === GROUP.PHOTO_OTHER || !required) return STEP.EXTRA
  return OUTSIDE_PHOTOS.has(id) ? STEP.OUTSIDE : STEP.INSIDE
}

export function stepOf(field, fields, answers) {
  if (OPINIONS.has(field.group)) return STEP.OPINION
  if (field.group === GROUP.PHOTO_OTHER) return STEP.EXTRA
  if (field.group === GROUP.PHOTO) return photoStep(fields.find(({ id }) => id === field.about) ?? {})
  if (field.type === 'IMAGE') return photoStep(field)
  return vehicleGroups(fields, answers).more.some(({ id }) => id === field.id) ? STEP.DETAILS : STEP.VEHICLE
}

export const fieldsOfStep = (stepId, fields, answers) => fields.filter((field) => stepOf(field, fields, answers) === stepId)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F106 */
export function missingOfStep(stepId, fields, answers, opened) {
  const own = new Set(fieldsOfStep(stepId, fields, answers).map(({ id }) => id))
  return missingIds(fields, answers, opened).filter((id) => own.has(id))
}

/**
 * Bước đầu tiên còn thiếu; đủ hết thì là bước gửi.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F107
 */
export function firstOpenStep(fields, answers, opened = []) {
  const index = STEPS.findIndex(({ id }) => missingOfStep(id, fields, answers, opened).length > 0)
  return index === -1 ? LAST : index
}

/** Bước chứa mục đầu tiên trong danh sách báo lỗi. */
export function stepIndexOf(fieldId, fields, answers) {
  const field = fields.find(({ id }) => id === fieldId)
  return field ? STEPS.findIndex(({ id }) => id === stepOf(field, fields, answers)) : -1
}

/**
 * Bước tự chọn chưa nhập gì thì được bỏ qua.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F105
 */
export function canSkip(index, fields, answers, opened) {
  const { id, optional } = STEPS[index]
  if (!optional) return false
  const places = [...criteriaOf(fields), ...placesOf(fields, GROUP.SELF_OTHER), ...placesOf(fields, GROUP.PHOTO_OTHER)]
  const own = fieldsOfStep(id, fields, answers)
  const started = places.some((place) => own.some((field) => field.id === place.id) && isOpen(place, answers, opened))
  return !started && own.every((field) => isBlank(answers[field.id]))
}

import { ROLES } from '../../constants/roles'
import { formatMileage } from '../../utils/format'
import { hasAnyRole, rolesOf } from '../../utils/roles'
import { contractErrorText } from './contractRules'
import { mileageError, VEHICLE_ID_RULES } from './fieldRules'
import { errorCode } from './sellRequestRules'

/** Quy tắc của biên bản nhận xe ký gửi. Hàm thuần, không gọi API. Backend kiểm tra lại cùng giới hạn. */

export const HANDOVER_ROLES = Object.freeze([ROLES.DELIVERY_STAFF, ROLES.MANAGER])
export const canReceiveCars = (user) => hasAnyRole(user, HANDOVER_ROLES)
export const isDeliveryStaff = (user) => hasAnyRole(user, [ROLES.DELIVERY_STAFF])
export const DELIVERY_STATUSES = Object.freeze(['AWAITING_HANDOVER', 'HANDOVER_REVIEW', 'CONSIGNMENT_ACTIVE'])
export const canClaimHandover = ({ status, handoverHandler }, user) => (
  canReceiveCars(user) && !handoverHandler && status === 'AWAITING_HANDOVER'
)

const FUEL_LEVELS = [
  { value: 'EMPTY', label: 'Gần hết' }, { value: 'QUARTER', label: '1/4' }, { value: 'HALF', label: '1/2' },
  { value: 'THREE_QUARTERS', label: '3/4' }, { value: 'FULL', label: 'Đầy' },
]
const PAPER_KINDS = [{ value: 'ORIGINAL', label: 'Bản gốc' }, { value: 'COPY', label: 'Bản sao' }, { value: 'NONE', label: 'Không nhận' }]
const KEY_COUNTS = [1, 2, 3, 4, 5].map((value) => ({ value, label: String(value) }))

const upper = (value) => value.trim().replace(/\s+/g, ' ').toUpperCase()
const readOffCar = { group: 'car', clean: upper }
/** Thứ tự ở đây là thứ tự trên form và khi tìm ô sai đầu tiên. */
export const HANDOVER_FIELDS = Object.freeze([
  { name: 'receivedAt', label: 'Thời điểm nhận xe', group: 'time' },
  { name: 'plate', label: 'Biển số', max: 15, ...readOffCar },
  { name: 'vin', label: 'Số khung', max: 30, ...readOffCar },
  { name: 'engineNumber', label: 'Số máy', max: 30, ...readOffCar },
  { name: 'mileage', label: 'Số km', group: 'car', number: true, show: formatMileage },
  { name: 'keyCount', label: 'Số chìa khóa', group: 'items', options: KEY_COUNTS },
  { name: 'fuel', label: 'Mức nhiên liệu hoặc pin', group: 'items', options: FUEL_LEVELS },
  { name: 'registrationPaper', label: 'Giấy đăng ký xe', group: 'items', options: PAPER_KINDS },
  { name: 'inspectionPaper', label: 'Giấy đăng kiểm', group: 'items', options: PAPER_KINDS },
  { name: 'insurancePaper', label: 'Bảo hiểm', group: 'items', options: PAPER_KINDS },
  { name: 'condition', label: 'Tình trạng xe khi nhận', group: 'notes', max: 1000, long: true },
  { name: 'accessories', label: 'Phụ kiện, đồ kèm theo', group: 'notes', max: 1000, long: true, optional: true },
])
export const fieldsOf = (group) => HANDOVER_FIELDS.filter((field) => field.group === group)
export const handoverFieldId = (name) => `handover-${name}`

export const PHOTO_ITEMS = Object.freeze([
  { id: 'FRONT', label: 'Đầu xe', hint: 'Lấy trọn đầu xe và biển số' }, { id: 'REAR', label: 'Đuôi xe', hint: 'Lấy trọn đuôi xe và biển số' },
  { id: 'LEFT', label: 'Bên trái', hint: 'Lấy trọn thân xe' }, { id: 'RIGHT', label: 'Bên phải', hint: 'Lấy trọn thân xe' },
  { id: 'ODOMETER', label: 'Đồng hồ số km', hint: 'Bật khóa điện, chụp rõ số km' }, { id: 'KEYS', label: 'Chìa khóa', hint: 'Đặt tất cả chìa khóa cạnh nhau' },
  { id: 'DAMAGE', label: 'Trầy xước, hư hỏng', hint: 'Không bắt buộc, tối đa 10 ảnh', max: 10, optional: true },
].map((item) => ({ max: 3, ...item })))
/** Cùng mã với mục thiếu mà backend trả về. */
export const PAGE_ITEM = Object.freeze({ id: 'SIGNED_PAGES', label: 'bản ký', max: 5 })
export const photoItemId = (id) => `handover-photo-${id}`
export const roomFor = (item, files, pending) => (
  Math.max(0, item.max - [...files, ...pending].filter(({ itemId }) => itemId === item.id).length)
)
/** Trang đã ký không có `itemId`, thêm vào để dùng chung phần hiện ảnh. */
export const asPageFiles = (pages) => pages.map(({ id }) => ({ id, itemId: PAGE_ITEM.id }))

const VIETNAM_OFFSET_MS = 7 * 3600000
/** Giá trị của ô ngày giờ, luôn theo giờ Việt Nam bất kể máy đặt múi giờ nào. */
export const toLocalInput = (value) => (value ? new Date(new Date(value).getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 16) : '')
const fromLocalInput = (value) => {
  const time = Date.parse(`${value}:00+07:00`)
  return Number.isFinite(time) ? new Date(time).toISOString() : null
}
export function receivedParts(value) {
  const [date, time] = toLocalInput(value).split('T')
  return { date: date.split('-').reverse().join('/'), time }
}

export function handoverText(name, value) {
  if (value == null || value === '') return 'Không có'
  if (name === 'receivedAt') return `${receivedParts(value).time}, ${receivedParts(value).date}`
  const { options, show } = HANDOVER_FIELDS.find((field) => field.name === name)
  return options?.find((option) => option.value === value)?.label ?? (show ? show(value) : String(value))
}

const isText = ({ max }) => Boolean(max)

/** Nội dung đang nhập, lấy từ bản nháp. Các số đọc trên xe không được điền sẵn. */
export function initialHandover({ handover: { draft } }) {
  return Object.fromEntries(HANDOVER_FIELDS.map((field) => {
    if (field.name === 'receivedAt') return [field.name, toLocalInput(draft.receivedAt)]
    return [field.name, draft[field.name] ?? (isText(field) ? '' : null)]
  }))
}

export function handoverContent(input) {
  return Object.fromEntries(HANDOVER_FIELDS.map((field) => {
    const value = input[field.name]
    if (field.name === 'receivedAt') return [field.name, value ? fromLocalInput(value) : null]
    return [field.name, isText(field) ? (field.clean ?? ((text) => text.trim()))(value) || null : value ?? null]
  }))
}

export const hasUnsavedHandover = (input, { handover: { draft } }) => {
  const content = handoverContent(input)
  return HANDOVER_FIELDS.some(({ name }) => content[name] !== (draft[name] ?? null))
}

const plainId = (value) => String(value ?? '').toUpperCase().replace(/[\s.-]/g, '')

/**
 * So ô vừa nhập với hợp đồng: 'MISMATCH', 'LOWER' (số km thấp hơn) hoặc null.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F61
 */
export function contractDifference(name, value, comparison) {
  const expected = comparison.find(({ field }) => field === name)?.contract
  if (expected == null || value == null || value === '') return null
  if (name === 'mileage') return value < expected ? 'LOWER' : null
  return plainId(value) === plainId(expected) ? null : 'MISMATCH'
}

function fieldError(field, value) {
  if (field.optional) return ''
  if (field.number) return mileageError(value)
  if (field.options) return value == null ? `Chọn ${field.label.toLowerCase()}.` : ''
  return value.trim() ? '' : `Nhập ${field.label.toLowerCase()}.`
}

/**
 * Biển số, số khung, số máy đã nhập nhưng sai dạng. Hợp đồng cũ có thể đã ký với số lạ; xe mang đúng số đó thì nhận.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F99
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F101
 */
export function findShapeErrors(input, comparison = []) {
  const signed = new Map(comparison.map(({ field, contract }) => [field, contract]))
  const errors = {}
  for (const [name, rule] of Object.entries(VEHICLE_ID_RULES)) {
    const value = input[name]
    if (!value.trim() || (signed.has(name) && plainId(value) === plainId(signed.get(name)))) continue
    const message = rule(value)
    if (message) errors[name] = message
  }
  return errors
}

export const signedOnOf = ({ signedOn, contract }) => signedOn ?? contract?.signature?.signedOn

/** Nội dung còn thiếu trước khi in hoặc gửi, hoặc null. `first` là ô cần đưa tới. */
export function findHandoverErrors(input, { now, signedOn, comparison } = {}) {
  const missing = Object.fromEntries(HANDOVER_FIELDS.map((field) => [field.name, fieldError(field, input[field.name])]).filter(([, message]) => message))
  const errors = { ...missing, ...findShapeErrors(input, comparison) }
  if (!errors.receivedAt) {
    if (now && input.receivedAt > toLocalInput(now)) errors.receivedAt = 'Thời điểm nhận xe không được ở tương lai.'
    else if (signedOn && input.receivedAt.slice(0, 10) < signedOn) errors.receivedAt = 'Thời điểm nhận xe phải từ ngày ký hợp đồng.'
  }
  const first = HANDOVER_FIELDS.find(({ name }) => errors[name])
  return first ? { ...errors, first: handoverFieldId(first.name) } : null
}

/**
 * Chỗ đầu tiên còn thiếu khi nội dung đã đủ và đã lưu; null là gửi được.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F64
 */
export function findMissingFile({ photos, pages }) {
  const missing = PHOTO_ITEMS.filter(({ id, optional }) => !optional && !photos.some(({ itemId }) => itemId === id))
  if (missing.length) return { id: photoItemId(missing[0].id), text: `Còn thiếu ảnh: ${missing.map(({ label }) => label.toLowerCase()).join(', ')}.` }
  if (!pages.length) return { id: photoItemId(PAGE_ITEM.id), text: 'Tải ít nhất một ảnh bản đã ký.' }
  return null
}

/** Xe có thể đã ở showroom dù biên bản chưa xong, nên nhắc khi dừng ký gửi. */
export const carWasReceived = ({ handover }) => Boolean(handover && (handover.versions.length > 0 || handover.draft.receivedAt))

const mismatched = ({ handover }) => handover?.comparison.some(({ result }) => result === 'MISMATCH') ?? false

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F59
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F66
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F67
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F68
 */
export function handoverActions(request, user) {
  const { status, handoverHandler, handover } = request
  const manager = rolesOf(user).includes(ROLES.MANAGER)
  const userId = String(user?._id ?? user?.id ?? '')
  const handles = Boolean(handover) && (manager || (canReceiveCars(user) && Boolean(userId) && handoverHandler?.id === userId))
  const waiting = status === 'AWAITING_HANDOVER'
  const decide = manager && status === 'HANDOVER_REVIEW'
  const ownRecord = decide && handover?.versions.at(-1)?.submittedBy?.id === userId
  const mismatch = mismatched(request)
  return {
    show: waiting || Boolean(handoverHandler),
    claim: canClaimHandover(request, user),
    reassign: manager && (waiting || status === 'HANDOVER_REVIEW'),
    edit: handles && waiting,
    print: handles && ['HANDOVER_REVIEW', 'CONSIGNMENT_ACTIVE'].includes(status) && handover.versions.length > 0,
    decide, ownRecord, mismatch, approve: decide && !ownRecord && !mismatch,
  }
}

/** Ô của các bước khác trong hồ sơ, theo tên backend trả về. */
const OTHER_LABELS = [
  ['minVnd', 'Giá thấp nhất'], ['maxVnd', 'Giá cao nhất'], ['checklist', 'Kết quả từng mục'], ['items', 'Kết quả từng mục'], ['priceVnd', 'Giá mua'],
  ['conclusion', 'Kết luận cả xe'], ['note', 'Ghi chú'], ['signedOn', 'Ngày ký'], ['receivedOn', 'Ngày nhận tiền'], ['method', 'Hình thức'],
  ['reference', 'Mã giao dịch'],
].map(([id, label]) => ({ id, label }))
const labelOf = (name) => [...OTHER_LABELS, ...HANDOVER_FIELDS.map((field) => ({ id: field.name, label: field.label })), ...PHOTO_ITEMS, PAGE_ITEM].find(({ id }) => id === name)?.label

/**
 * Backend nêu tên mục sai hoặc thiếu; người dùng cần đọc được tên đó.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F103
 */
export function staffErrorText(error) {
  const names = error?.response?.data?.errors
  const labels = Array.isArray(names) ? names.map(labelOf).filter(Boolean).join(', ') : ''
  if (labels && errorCode(error) === 'HANDOVER_MISMATCH') return `Biên bản khác hợp đồng ở: ${labels}.`
  if (labels && errorCode(error) === 'HANDOVER_PHOTOS_REQUIRED') return `Còn thiếu ảnh: ${labels.toLowerCase()}.`
  const text = contractErrorText(error)
  return labels && !text.startsWith('Cần kiểm tra lại') ? `Cần kiểm tra lại: ${labels}.` : text
}

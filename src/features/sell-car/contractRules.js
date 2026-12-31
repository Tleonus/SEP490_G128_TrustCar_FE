import { ROLES } from '../../constants/roles'
import { formatMileage, formatPrice } from '../../utils/format'
import { hasAnyRole, rolesOf } from '../../utils/roles'
import { mileageError, ownerNameError, priceError, VEHICLE_ID_RULES, yearError } from './fieldRules'
import { isContactPhone, sellRequestErrorText } from './sellRequestRules'
import { vietnamDate } from './visitTime'

/** Quy tắc của hợp đồng ký gửi và ghi nhận tiền. Hàm thuần, không gọi API. Backend kiểm tra lại cùng giới hạn. */

export const CONTRACT_ROLES = Object.freeze([ROLES.SALES_STAFF, ROLES.MANAGER])
export const canHandleContracts = (user) => hasAnyRole(user, CONTRACT_ROLES)

export const AT_SHOWROOM = 'AT_SHOWROOM'
export const WITH_CUSTOMER = 'WITH_CUSTOMER'
export const LOCATIONS = Object.freeze([
  { value: AT_SHOWROOM, label: 'Để tại showroom' },
  { value: WITH_CUSTOMER, label: 'Khách giữ xe' },
])
export const PAYMENT_METHODS = Object.freeze([{ value: 'CASH', label: 'Tiền mặt' }, { value: 'TRANSFER', label: 'Chuyển khoản' }])
const labelIn = (options, value) => options.find((option) => option.value === value)?.label ?? 'Chưa có'
export const locationLabel = (value) => labelIn(LOCATIONS, value)
export const methodLabel = (value) => labelIn(PAYMENT_METHODS, value)

export const ADVANCE = Object.freeze({ min: 5000000, max: 10000000 })
export const MAX_DAYS = 365
export const MAX_PAGES = 10
export const MAX_EXTRA_TERMS = 2000
/** Ảnh bản ký dùng chung bộ gửi ảnh của thẩm định lần 2, tất cả thuộc một mục. */
export const PAGE_ITEM = Object.freeze({ id: 'contract-page', label: 'bản ký' })

const identity = (value) => value
/** Sửa giống backend trước khi lưu, để bản vừa lưu không bị báo là còn thay đổi. */
const oneLine = (value) => value.trim().replace(/\s+/g, ' ')
const upper = (value) => oneLine(value).toUpperCase()
/** Thứ tự ở đây là thứ tự trên form, trên bản tóm tắt và khi tìm ô sai đầu tiên. */
export const TERM_FIELDS = Object.freeze([
  { name: 'ownerName', label: 'Tên chủ xe', max: 100 },
  { name: 'ownerPhone', label: 'Số điện thoại', max: 20, clean: (value) => value.replace(/[\s\-().]/g, '').replace(/^\+84/, '0') },
  { name: 'make', label: 'Hãng xe', max: 100 },
  { name: 'model', label: 'Dòng xe', max: 100 },
  { name: 'variant', label: 'Phiên bản', max: 100, optional: true },
  { name: 'year', label: 'Năm sản xuất', number: true, show: String },
  { name: 'color', label: 'Màu xe', max: 50 },
  { name: 'mileage', label: 'Số km', number: true, show: formatMileage },
  { name: 'plate', label: 'Biển số', max: 15, clean: upper },
  { name: 'vin', label: 'Số khung', max: 30, clean: upper },
  { name: 'engineNumber', label: 'Số máy', max: 30, clean: upper },
  { name: 'location', label: 'Nơi để xe', show: locationLabel },
  { name: 'minPriceVnd', label: 'Giá bán tối thiểu', money: true, show: formatPrice },
  { name: 'feeVnd', label: 'Phí ký gửi', money: true, show: formatPrice },
  { name: 'payableVnd', label: 'Khoản phải nộp khi ký', money: true, show: formatPrice },
  { name: 'durationDays', label: 'Thời hạn', number: true, min: 1, limit: MAX_DAYS, show: (value) => `${value} ngày` },
  { name: 'extraTerms', label: 'Điều khoản bổ sung', max: MAX_EXTRA_TERMS, optional: true, clean: (value) => value.trim() },
])
export const fieldOf = (name) => TERM_FIELDS.find((field) => field.name === name)
const isText = ({ max }) => Boolean(max)

export const termText = (name, value) => (value == null || value === '' ? 'Không có' : (fieldOf(name).show ?? identity)(value))
export const contractFieldId = (name) => `contract-${name}`

/** Nội dung đang nhập, lấy từ bản nháp backend trả về. */
export function initialContract({ contract }) {
  const draft = contract?.draft ?? {}
  return Object.fromEntries(TERM_FIELDS.map((field) => [field.name, draft[field.name] ?? (isText(field) ? '' : null)]))
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F46 */
export function withPayable(input) {
  if (input.location === WITH_CUSTOMER) return { ...input, payableVnd: input.feeVnd }
  return input
}

/** Đổi nơi để xe thì khoản phải nộp cũ không còn đúng cách tính. */
export function changeTerms(input, values) {
  const moved = 'location' in values && values.location !== input.location
  return withPayable({ ...input, ...values, ...(moved && values.location === AT_SHOWROOM ? { payableVnd: null } : {}) })
}

export function contractCommand(input, version) {
  const terms = TERM_FIELDS.map((field) => [field.name, isText(field) ? (field.clean ?? oneLine)(input[field.name]) || null : input[field.name]])
  return { version, terms: Object.fromEntries(terms) }
}

export const hasUnsavedContract = (input, request) => (
  JSON.stringify(contractCommand(input)) !== JSON.stringify(contractCommand(initialContract(request)))
)

const isMoney = (value) => Number.isSafeInteger(value) && value > 0

function fieldError(field, value) {
  if (isText(field)) return field.optional || value.trim() ? '' : `Nhập ${field.label.toLowerCase()}.`
  if (field.money) return isMoney(value) ? '' : `Nhập ${field.label.toLowerCase()}, là số nguyên lớn hơn 0.`
  if (field.number) {
    if (field.limit == null) return Number.isSafeInteger(value) ? '' : `Nhập ${field.label.toLowerCase()}.`
    return Number.isSafeInteger(value) && value >= field.min && value <= field.limit ? '' : `Nhập ${field.label.toLowerCase()} hợp lệ.`
  }
  return value ? '' : `Chọn ${field.label.toLowerCase()}.`
}

/** Ô đã có nội dung nhưng chưa đúng dạng hoặc khoảng giá trị. */
const shapeRules = (thisYear) => ({
  ...VEHICLE_ID_RULES, ownerName: ownerNameError, mileage: mileageError,
  year: (value) => yearError(value, thisYear), minPriceVnd: (value) => priceError(value, 'giá bán tối thiểu'),
})

function moneyErrors({ location, minPriceVnd, feeVnd, payableVnd }) {
  const errors = {}
  if (isMoney(feeVnd) && isMoney(minPriceVnd) && feeVnd >= minPriceVnd) errors.feeVnd = 'Phí ký gửi phải nhỏ hơn giá bán tối thiểu.'
  if (location === AT_SHOWROOM && isMoney(payableVnd)) {
    if (payableVnd < ADVANCE.min || payableVnd > ADVANCE.max) errors.payableVnd = 'Xe để tại showroom thì khách nộp từ 5 đến 10 triệu.'
    else if (isMoney(feeVnd) && payableVnd > feeVnd) errors.payableVnd = 'Khoản nộp trước không được lớn hơn phí ký gửi.'
  }
  return errors
}

/**
 * Lỗi phải sửa trước khi gửi Manager, hoặc null. `first` là ô cần đưa tới.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F47
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F99
 */
export function findContractErrors(raw, today = vietnamDate(Date.now())) {
  const input = withPayable(raw)
  const rules = shapeRules(Number(today.slice(0, 4)))
  const errors = Object.fromEntries(TERM_FIELDS.map((field) => [field.name, fieldError(field, input[field.name]) || (rules[field.name]?.(input[field.name]) ?? '')]).filter(([, message]) => message))
  if (!errors.ownerPhone && !isContactPhone(input.ownerPhone)) errors.ownerPhone = 'Số điện thoại chưa đúng.'
  // Khách giữ xe thì khoản phải nộp lấy từ phí, nên chỉ báo lỗi ở ô phí.
  if (input.location === WITH_CUSTOMER) delete errors.payableVnd
  const all = { ...moneyErrors(input), ...errors }
  const first = TERM_FIELDS.find(({ name }) => all[name])
  return first ? { ...all, first: contractFieldId(first.name) } : null
}

/**
 * Các điều khoản khác nhau giữa hai phiên bản gần nhất.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F48
 */
export function contractChanges(versions) {
  const [previous, latest] = versions.slice(-2)
  if (!latest) return []
  return TERM_FIELDS.filter(({ name }) => previous.terms[name] !== latest.terms[name]).map(({ name, label }) => ({
    name, label, before: termText(name, previous.terms[name]), after: termText(name, latest.terms[name]),
  }))
}

export const activePayment = ({ contract }) => contract?.payments.find(({ voidedAt }) => !voidedAt) ?? null

const OPEN = ['CONSIGNMENT_REQUESTED', 'CONTRACT_REVIEW', 'CONTRACT_APPROVED', 'CONTRACT_SIGNED', 'AWAITING_HANDOVER', 'HANDOVER_REVIEW', 'CONSIGNMENT_ACTIVE']
const UNSIGNED = OPEN.slice(0, 3)
/** Biên bản đang chờ duyệt thì phải trả lại trước rồi mới hủy ghi nhận tiền được. */
const PAID = ['AWAITING_HANDOVER', 'CONSIGNMENT_ACTIVE']

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F44
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F48
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F49
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F52
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F53
 */
export function contractActions({ status, contractHandler, contract }, user) {
  const manager = rolesOf(user).includes(ROLES.MANAGER)
  const userId = String(user?._id ?? user?.id ?? '')
  const handles = manager || (canHandleContracts(user) && Boolean(userId) && contractHandler?.id === userId)
  const at = (...statuses) => statuses.includes(status)
  const written = handles && Boolean(contractHandler)
  return {
    show: Boolean(contractHandler) || at(...OPEN),
    read: written,
    claim: canHandleContracts(user) && !contractHandler && at('CONSIGNMENT_REQUESTED'),
    reassign: manager && at(...OPEN),
    edit: written && at('CONSIGNMENT_REQUESTED'),
    decide: manager && at('CONTRACT_REVIEW'),
    approve: manager && at('CONTRACT_REVIEW') && contract?.versions.at(-1)?.submittedBy?.id !== userId,
    print: written && at(...OPEN.slice(2)),
    reopen: written && at('CONTRACT_APPROVED'),
    sign: written && at('CONTRACT_APPROVED'),
    pay: written && at('CONTRACT_SIGNED'),
    voidPayment: manager && at(...PAID),
    stop: (handles && at(...UNSIGNED)) || (manager && at('CONTRACT_SIGNED')),
  }
}

/** Ngày sớm nhất được ký là ngày Manager duyệt. */
export const firstSigningDay = ({ versions }) => vietnamDate(Date.parse(versions.at(-1).decidedAt))

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F50
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F100
 */
export function findSignatureError({ signedOn, pages, today, from }) {
  if (!pages) return 'Tải ít nhất một ảnh bản đã ký.'
  if (!signedOn) return 'Nhập ngày ký.'
  if (signedOn < from) return `Ngày ký phải từ ngày Manager duyệt, ${formatDay(from)}.`
  return signedOn > today ? 'Ngày ký không được ở tương lai.' : ''
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F51
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F100
 */
export function findPaymentErrors({ method, receivedOn, reference }, { today, signedOn }) {
  const errors = {}
  if (!method) errors.method = 'Chọn hình thức nộp tiền.'
  if (!receivedOn) errors.receivedOn = 'Nhập ngày nhận tiền.'
  else if (receivedOn > today) errors.receivedOn = 'Ngày nhận không được ở tương lai.'
  else if (receivedOn < signedOn) errors.receivedOn = `Ngày nhận phải từ ngày ký hợp đồng, ${formatDay(signedOn)}.`
  if (method === 'TRANSFER' && !reference.trim()) errors.reference = 'Nhập mã giao dịch.'
  return Object.keys(errors).length ? errors : null
}

/** Ngày YYYY-MM-DD thành DD/MM/YYYY, không đổi múi giờ. */
export const formatDay = (value) => value?.split('-').reverse().join('/') ?? 'Chưa có'

/** Backend nêu tên trường sai; người dùng cần đọc được tên đó. */
export function contractErrorText(error) {
  const names = error?.response?.data?.errors
  const labels = Array.isArray(names) ? names.map((name) => fieldOf(name)?.label).filter(Boolean) : []
  return labels.length ? `Cần kiểm tra lại: ${labels.join(', ')}.` : sellRequestErrorText(error)
}

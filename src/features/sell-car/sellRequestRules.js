import { ROLES } from '../../constants/roles'
import { hasAnyRole, rolesOf } from '../../utils/roles'

/** Câu chữ, nút và kiểm tra dữ liệu của hồ sơ bán xe. Hàm thuần, không gọi API. */

export const SELL_REQUEST_STATUS = Object.freeze({
  SUBMITTED: { label: 'Chờ tiếp nhận', tone: 'waiting' },
  IN_REVIEW: { label: 'Đang thẩm định', tone: 'waiting' },
  QUOTED: { label: 'Đã có giá tham khảo', tone: 'pass' },
  VISIT_SCHEDULED: { label: 'Đã hẹn mang xe đến', tone: 'pass' },
  REJECTED: { label: 'Showroom từ chối', tone: 'fail' },
  WITHDRAWN: { label: 'Khách đã dừng', tone: 'fail' },
})

export const QUOTE_NOTICE = 'Giá tham khảo, chưa phải cam kết mua'
export const MAX_CHECKLIST_ITEMS = 50
export const MAX_TEXT_LENGTH = 1000
export const HANDLER_ROLES = Object.freeze([ROLES.INSPECTOR_STAFF, ROLES.MANAGER])

export const CHECKLIST_RESULTS = Object.freeze([
  { value: 'PASS', label: 'Đạt' },
  { value: 'FAIL', label: 'Không đạt' },
  { value: 'NEEDS_VISIT', label: 'Cần xem trực tiếp' },
])
export const checklistResultLabel = (result) => (
  CHECKLIST_RESULTS.find(({ value }) => value === result)?.label ?? 'Chưa có kết quả'
)

const ACTION_LABELS = {
  SUBMIT: 'Gửi hồ sơ',
  CLAIM: 'Showroom tiếp nhận',
  SAVE_REVIEW: 'Lưu nháp thẩm định',
  QUOTE: 'Gửi giá tham khảo',
  REJECT: 'Showroom từ chối',
  REASSIGN: 'Giao lại hồ sơ',
  ACCEPT: 'Khách đồng ý, chốt ngày mang xe đến',
  RESCHEDULE: 'Đổi ngày mang xe đến',
  WITHDRAW: 'Khách dừng hồ sơ',
}
export const actionLabel = (action) => ACTION_LABELS[action] ?? 'Cập nhật hồ sơ'

const NEXT_STEPS = {
  SUBMITTED: 'Showroom sẽ tiếp nhận và thẩm định thông tin xe. Bạn chưa cần làm gì thêm.',
  IN_REVIEW: 'Nhân viên kiểm định đang xem hồ sơ. Kết quả sẽ hiện tại đây.',
  QUOTED: 'Xem giá tham khảo, sau đó đồng ý và chọn ngày mang xe đến, hoặc dừng hồ sơ.',
  VISIT_SCHEDULED: 'Mang xe đến showroom đúng giờ hẹn để kiểm tra trực tiếp.',
  REJECTED: 'Hồ sơ đã kết thúc. Bạn có thể gửi hồ sơ khác khi thông tin xe thay đổi.',
  WITHDRAWN: 'Bạn đã dừng hồ sơ này.',
}
/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F04 */
export const customerNextStep = (status) => NEXT_STEPS[status] ?? ''

const OPEN_STATUSES = ['SUBMITTED', 'IN_REVIEW', 'QUOTED', 'VISIT_SCHEDULED']

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F08
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F09
 */
export function customerActions({ status, visit }, now) {
  return {
    accept: status === 'QUOTED',
    reschedule: status === 'VISIT_SCHEDULED' && Boolean(visit) && now < Date.parse(visit.scheduledAt),
    withdraw: OPEN_STATUSES.includes(status),
  }
}

export const canHandleSellRequests = (user) => hasAnyRole(user, HANDLER_ROLES)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F12 */
export function staffActions({ status, assignee }, user) {
  const manager = rolesOf(user).includes(ROLES.MANAGER)
  const userId = String(user?._id ?? user?.id ?? '')
  const handler = manager || (canHandleSellRequests(user) && Boolean(userId) && assignee?.id === userId)
  return {
    claim: canHandleSellRequests(user) && status === 'SUBMITTED',
    review: handler && status === 'IN_REVIEW',
    quote: handler && ['IN_REVIEW', 'QUOTED'].includes(status),
    reject: handler && status === 'IN_REVIEW',
    reassign: manager && ['IN_REVIEW', 'QUOTED', 'VISIT_SCHEDULED'].includes(status),
  }
}

/** Bản nháp đang làm, hoặc báo giá gần nhất khi nhân viên muốn gửi lại giá. */
export function initialReview({ draft, quotes = [] }) {
  const source = draft ?? quotes.at(-1)
  return {
    checklist: (source?.checklist ?? []).map((item) => ({ ...item })),
    note: source?.note ?? '',
    minVnd: source?.range?.minVnd ?? null,
    maxVnd: source?.range?.maxVnd ?? null,
  }
}

export const reviewCommand = ({ checklist, note, minVnd, maxVnd }, version) => ({
  version, checklist, note: note.trim() || null, range: { minVnd, maxVnd },
})

const isPrice = (value) => Number.isSafeInteger(value) && value > 0

/**
 * Lỗi phải sửa trước khi gửi kết quả cho khách; rỗng là gửi được.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F15
 */
export function findQuoteErrors({ checklist, minVnd, maxVnd }) {
  const errors = {}
  const items = checklist.filter(({ result }) => !result).map(({ id }) => id)
  if (!checklist.length) errors.checklist = 'Thêm ít nhất một mục kiểm tra.'
  else if (items.length) errors.checklist = `Còn ${items.length} mục chưa có kết quả.`
  if (!isPrice(minVnd)) errors.minVnd = 'Nhập giá thấp nhất, là số nguyên lớn hơn 0.'
  if (!isPrice(maxVnd)) errors.maxVnd = 'Nhập giá cao nhất, là số nguyên lớn hơn 0.'
  else if (isPrice(minVnd) && minVnd > maxVnd) errors.maxVnd = 'Giá cao nhất phải từ giá thấp nhất trở lên.'
  return { ...errors, ...(items.length ? { items } : {}) }
}

const ERROR_TEXT = {
  VALIDATION_ERROR: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
  REASON_REQUIRED: 'Vui lòng nhập lý do từ chối.',
  SELL_REQUEST_NOT_FOUND: 'Không tìm thấy hồ sơ bán xe.',
  ASSESSMENT_NOT_FOUND: 'Không tìm thấy phiếu tự đánh giá.',
  ASSESSMENT_NOT_SUBMITTED: 'Vui lòng nộp phiếu kiểm định trước khi gửi hồ sơ.',
  ASSESSMENT_PHOTOS_REQUIRED: 'Phiếu này còn thiếu ảnh bắt buộc nên chưa gửi bán được. Làm phiếu mới và chụp đủ ảnh theo hướng dẫn.',
  SELL_REQUEST_ALREADY_OPEN: 'Xe này đang có một hồ sơ chưa kết thúc. Mở mục Theo dõi hồ sơ để xem.',
  SELL_REQUEST_REFERENCE_CONFLICT: 'Lượt gửi này đã được dùng. Vui lòng gửi lại.',
  SELL_REQUEST_STATE_CONFLICT: 'Hồ sơ đã được thay đổi ở nơi khác. Tải lại để xem bản mới nhất.',
  QUOTE_VERSION_CHANGED: 'Showroom vừa cập nhật giá tham khảo. Vui lòng xem lại trước khi đồng ý.',
  SELL_REQUEST_LIMIT: 'Bạn đã gửi 10 hồ sơ trong 24 giờ. Vui lòng thử lại sau.',
  SELL_REQUEST_UNAVAILABLE: 'Hệ thống chưa thể xử lý hồ sơ bán xe. Vui lòng thử lại.',
}
export const errorCode = (error) => error?.response?.data?.code ?? null

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F19 */
export function sellRequestErrorText(error) {
  if (error?.response?.status === 403) return 'Tài khoản của bạn không có quyền thực hiện thao tác này.'
  if (!error?.response) return 'Không thể kết nối hệ thống. Kiểm tra mạng rồi thử lại.'
  return ERROR_TEXT[errorCode(error)] ?? 'Hệ thống chưa thể xử lý yêu cầu. Vui lòng thử lại.'
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F07 */
export const needsFreshCopy = (error) => ['SELL_REQUEST_STATE_CONFLICT', 'QUOTE_VERSION_CHANGED'].includes(errorCode(error))

const PHONE_PATTERN = /^(?:0|\+84)[3-9]\d{8}$/
export const isContactPhone = (value) => PHONE_PATTERN.test(String(value ?? '').replace(/[\s\-().]/g, ''))

/**
 * Cùng nội dung thì giữ mã gửi cũ, để thử lại sau lỗi mạng không tạo hồ sơ thứ hai.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F03
 */
export function submissionFor(previous, content, makeId) {
  const signature = JSON.stringify(content)
  return previous?.signature === signature ? previous : { signature, requestRef: makeId() }
}

/**
 * Khóa lưu giá của bản cũ trong trình duyệt, phải xóa vì khách chưa được xem giá hệ thống.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 */
export const stalePriceKeys = (keys) => keys.filter((key) => /^trustcar:cpo-assessment:.+:valuation$/.test(key))

const wholeNumber = new Intl.NumberFormat('vi-VN')
export const formatRange = ({ minVnd, maxVnd }) => (
  minVnd === maxVnd ? `${wholeNumber.format(minVnd)}\u00a0₫` : `${wholeNumber.format(minVnd)} – ${wholeNumber.format(maxVnd)}\u00a0₫`
)

export const vehicleTitle = ({ make, model } = {}) => {
  if (!make || !model) return make || model || 'Xe chưa có tên'
  return model.toLowerCase().startsWith(`${make.toLowerCase()} `) ? model : `${make} ${model}`
}

export const vehicleFacts = ({ variant, year, mileage } = {}) => [
  variant, year, Number.isFinite(mileage) ? `${wholeNumber.format(mileage)} km` : null,
].filter(Boolean).join(' · ')

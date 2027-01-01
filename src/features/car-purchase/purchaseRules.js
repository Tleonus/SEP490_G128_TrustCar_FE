import { ROLES } from '../../constants/roles'
import { hasAnyRole } from '../../utils/roles'
import { depositErrorMessage } from '../deposits/utils/depositErrors'
import { isContactPhone } from '../sell-car/sellRequestRules'
import { classifyAppointmentError } from '../test-drive-booking/utils/appointmentErrors'

/** Trạng thái, nút, câu chữ và mã lỗi của đơn mua xe. Hàm thuần, không gọi API. */

export const MAX_NOTE = 500

export const PURCHASE_STATUS = Object.freeze({
  SUBMITTED: { label: 'Chờ showroom xác nhận', staff: 'Chờ xác nhận', tone: 'wait' },
  DEPOSIT_OFFERED: { label: 'Chờ bạn chọn cọc', staff: 'Chờ khách chọn cọc', tone: 'wait' },
  DEPOSIT_PENDING: { label: 'Chờ trả tiền cọc', staff: 'Chờ khách trả cọc', tone: 'wait' },
  VISIT_READY: { label: 'Sẵn sàng xem xe', staff: 'Sẵn sàng xem xe', tone: 'pass' },
  CANCELLED: { label: 'Đã hủy', staff: 'Đã hủy', tone: 'fail' },
})
const DEPOSIT_STATE = {
  PENDING: 'Chờ trả cọc', PAID: 'Đã nhận cọc', REFUND_PENDING: 'Chờ hoàn cọc', REFUNDED: 'Đã hoàn cọc',
}
export const PAYMENT_PLANS = Object.freeze([
  { value: 'FULL', label: 'Trả thẳng' }, { value: 'LOAN', label: 'Vay ngân hàng' }, { value: 'UNDECIDED', label: 'Chưa quyết định' },
])

export const statusView = (status, { staff = false } = {}) => {
  const view = PURCHASE_STATUS[status] ?? { label: 'Đang cập nhật', staff: 'Đang cập nhật', tone: 'wait' }
  return { label: staff ? view.staff : view.label, tone: view.tone }
}
export const paymentPlanLabel = (value) => PAYMENT_PLANS.find((plan) => plan.value === value)?.label ?? 'Chưa quyết định'

/** Tình trạng cọc trong một câu ngắn. */
export function depositLabel({ depositState, depositChoice }) {
  if (DEPOSIT_STATE[depositState]) return DEPOSIT_STATE[depositState]
  return depositChoice === 'NO_DEPOSIT' ? 'Không cọc' : 'Chưa cọc'
}

const isOpen = ({ status }) => status !== 'CANCELLED'
const OFFERING = ['DEPOSIT_OFFERED', 'VISIT_READY']
/** Showroom đang giữ tiền thì không hủy thẳng được. */
export const holdsMoney = ({ depositState }) => ['PAID', 'REFUND_PENDING'].includes(depositState)
/** Giờ hẹn đã qua hay chưa; `now` tính bằng mili giây. */
export const visitPassed = ({ visit }, now) => Date.parse(visit.scheduledAt) <= now

/**
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F06
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F11
 */
export function customerActions(request) {
  const canDeposit = OFFERING.includes(request.status) && Boolean(request.policy) && !request.policy.acceptedAt
  return {
    choose: request.status === 'DEPOSIT_OFFERED',
    deposit: canDeposit,
    skip: request.status === 'DEPOSIT_OFFERED',
    pay: request.status === 'DEPOSIT_PENDING' && request.depositState === 'PENDING',
    cancel: isOpen(request) && !holdsMoney(request),
    contact: isOpen(request) && holdsMoney(request),
  }
}

/**
 * Nhân viên bán hàng làm đơn của mình và đơn chưa có người phụ trách; Manager làm mọi đơn.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F16
 */
export function staffActions(request, user) {
  const manager = hasAnyRole(user, [ROLES.MANAGER])
  const mine = !request.handler || request.handler.id === (user?._id ?? user?.id)
  const allowed = manager || (hasAnyRole(user, [ROLES.SALES_STAFF]) && mine)
  const free = !holdsMoney(request)
  return {
    confirm: allowed && request.status === 'SUBMITTED',
    cancel: allowed && isOpen(request) && free,
    reassign: manager && isOpen(request) && Boolean(request.handler),
    moveVisit: allowed && isOpen(request) && request.depositState !== 'PENDING' && request.depositState !== 'REFUND_PENDING',
    recordDeposit: allowed && OFFERING.includes(request.status) && free && Boolean(request.policy),
    confirmPayment: allowed && request.status === 'DEPOSIT_PENDING' && request.depositState === 'PENDING',
  }
}

const NEXT_STEP = {
  SUBMITTED: 'Showroom sẽ gọi hoặc nhắn để xác nhận lịch xem xe. Bạn chưa cần làm gì.',
  DEPOSIT_OFFERED: 'Showroom đã xác nhận lịch. Hãy chọn cọc giữ xe hoặc đến xem không cọc.',
  DEPOSIT_PENDING: 'Hãy trả tiền cọc trước hạn. Quá hạn thì xe được mở bán lại.',
}

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F05 */
export function nextStep(request, now) {
  if (request.status === 'CANCELLED') {
    const moneyBack = { REFUND_PENDING: ' Showroom đang làm thủ tục hoàn cọc cho bạn.', REFUNDED: ' Tiền cọc đã được hoàn.' }[request.depositState] ?? ''
    return `Đơn đã kết thúc.${moneyBack}`
  }
  if (request.depositState === 'REFUND_PENDING') return 'Khoản cọc trước đang chờ hoàn. Hãy liên hệ showroom nếu cần hỗ trợ.'
  if (request.status === 'VISIT_READY') {
    if (visitPassed(request, now)) return 'Đã qua giờ hẹn xem xe. Showroom sẽ liên hệ với bạn về bước tiếp theo.'
    return request.depositState === 'PAID'
      ? 'Xe đang được giữ cho bạn. Hãy đến showroom đúng giờ hẹn để xem xe.'
      : 'Hãy đến showroom đúng giờ hẹn để xem xe. Xe chưa được giữ riêng cho bạn.'
  }
  if (visitPassed(request, now)) return 'Đã qua giờ hẹn xem xe. Hãy liên hệ showroom để hẹn lại.'
  return NEXT_STEP[request.status] ?? ''
}

const STEPS = ['Gửi đơn mua', 'Showroom xác nhận', 'Chọn cọc', 'Đến xem xe']
const STEP_OF = { SUBMITTED: 1, DEPOSIT_OFFERED: 2, DEPOSIT_PENDING: 2, VISIT_READY: 3 }

/** Các mốc của đơn. Đơn đã hủy dừng ở mốc cuối cùng đã đi tới. */
export function milestones({ status, history }) {
  const cancelled = status === 'CANCELLED'
  const reached = cancelled ? history.findLast(({ action }) => action === 'CANCEL')?.from : status
  return { current: STEP_OF[reached] ?? 1, cancelled, titles: STEPS }
}

const ACTIONS = {
  SUBMIT: 'Gửi đơn mua xe',
  CREATE_FOR_CUSTOMER: 'Showroom tạo đơn giúp khách',
  CONFIRM: 'Showroom xác nhận lịch xem xe và gửi chính sách cọc',
  CANCEL: 'Hủy đơn',
  REASSIGN: 'Đổi người phụ trách',
  ADD_SLIP: 'Lưu ảnh phiếu chính sách có chữ ký',
  START_DEPOSIT: 'Đồng ý chính sách và chọn cọc giữ xe',
  SKIP_DEPOSIT: 'Chọn đến xem xe, không cọc',
  DEPOSIT_PAID: 'Đã nhận tiền cọc',
  DEPOSIT_ENDED: 'Lượt giữ xe kết thúc, xe được mở bán lại',
  DEPOSIT_REVIEW: 'Khoản cọc cần showroom kiểm tra',
  DEPOSIT_REFUNDED: 'Đã hoàn tiền cọc',
  MOVE_VISIT: 'Đổi giờ hẹn xem xe',
}
const CAUSES = { CAR_UNAVAILABLE: 'Xe không còn bán.', VISIT_CANCELLED: 'Lịch xem xe đã bị hủy.' }
export const historyTitle = ({ action }) => ACTIONS[action] ?? 'Cập nhật đơn'
export const historyNote = ({ cause, reason }) => [CAUSES[cause], reason && `Lý do: ${reason}`].filter(Boolean).join(' ')

/**
 * Lịch xem xe còn mở của khách cho đúng xe này.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F03
 */
export function openVisitFor(visits, carId, now) {
  const open = ({ status }) => ['PENDING', 'CONFIRMED'].includes(status)
  return (visits ?? []).find((visit) => open(visit) && Date.parse(visit.scheduledAt) > now
    && (visit.appointments ?? []).some((item) => open(item) && String(item.car?._id ?? item.car) === String(carId))) ?? null
}

/** @returns {Record<string, string>} Lỗi theo ô, rỗng khi gửi được. */
export function purchaseFormErrors({ contactPhone, note }, { hasSlot }) {
  return {
    ...(isContactPhone(contactPhone) ? {} : { contactPhone: 'Nhập số điện thoại Việt Nam, ví dụ 0912 345 678.' }),
    ...((note ?? '').length > MAX_NOTE ? { note: `Tối đa ${MAX_NOTE} ký tự.` } : {}),
    ...(hasSlot ? {} : { scheduledAt: 'Hãy chọn ngày và giờ xem xe.' }),
  }
}

export const errorCode = (error) => error?.response?.data?.code ?? null
const ERROR_TEXT = {
  PURCHASE_NOT_FOUND: 'Không tìm thấy đơn mua xe này.',
  CUSTOMER_NOT_FOUND: 'Không tìm thấy khách có tài khoản. Hãy nhờ khách đăng ký trước.',
  PURCHASE_ALREADY_OPEN: 'Xe này đã có đơn mua chưa kết thúc của khách.',
  PURCHASE_REFERENCE_CONFLICT: 'Lần gửi trước đã tạo một đơn khác. Hãy xem lại danh sách đơn mua.',
  PURCHASE_STATE_CONFLICT: 'Đơn vừa thay đổi ở nơi khác. Hãy xem lại bản mới nhất.',
  PURCHASE_REQUIRED: 'Hãy gửi đơn mua xe trước khi đặt cọc.',
  PURCHASE_DEPOSIT_PAID: 'Đơn này có tiền cọc chưa xử lý xong nên chưa làm được. Hãy liên hệ showroom.',
  PURCHASE_VISIT_PASSED: 'Đã qua giờ hẹn xem xe. Hãy hẹn lại trước khi cọc.',
  DEPOSIT_POLICY_CHANGED: 'Chính sách cọc vừa thay đổi. Hãy đọc lại bản mới rồi đồng ý.',
  VISIT_TOO_FAR_FOR_DEPOSIT: 'Showroom chỉ nhận cọc khi giờ hẹn trong 7 ngày tới. Hãy đổi sang giờ sớm hơn.',
  POLICY_SLIP_REQUIRED: 'Cần tải ảnh phiếu chính sách khách đã ký trước khi ghi nhận cọc.',
  DEPOSIT_LIMIT_REACHED: 'Mỗi khách chỉ giữ được một xe cùng lúc, và tài khoản này đang giữ một xe khác.',
  REASON_REQUIRED: 'Hãy nhập lý do.',
  PURCHASE_LIMIT_REACHED: 'Bạn đã gửi quá nhiều đơn trong 24 giờ. Vui lòng thử lại sau.',
  PURCHASE_UNAVAILABLE: 'Hệ thống tạm thời chưa xử lý được đơn mua xe. Vui lòng thử lại.',
  CAR_HELD_BY_DEPOSIT: 'Xe đang được giữ bởi tiền cọc của một khách.',
  APPOINTMENT_CAR_UNAVAILABLE: 'Xe này không còn mở bán. Hãy chọn xe khác.',
  PROFILE_INCOMPLETE: 'Hãy bổ sung họ tên và số điện thoại trong hồ sơ trước.',
}

/** Lỗi nào cũng thành một câu tiếng Việt nói rõ cách sửa. */
export function purchaseErrorText(error) {
  if (!error?.response) return 'Không thể kết nối hệ thống. Kiểm tra mạng rồi thử lại.'
  const code = errorCode(error)
  if (ERROR_TEXT[code]) return ERROR_TEXT[code]
  if (error.response.status === 403) return 'Tài khoản của bạn không có quyền với đơn này.'
  if (code === 'VALIDATION_ERROR') {
    const [first] = [error.response.data.errors].flat()
    return first?.message ?? 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.'
  }
  if (code?.startsWith('APPOINTMENT_')) return classifyAppointmentError(error).message
  if (code?.startsWith('DEPOSIT_')) return depositErrorMessage(error)
  return 'Hệ thống chưa thể xử lý yêu cầu. Vui lòng thử lại.'
}

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F17 */
export const needsFreshCopy = (error) => ['PURCHASE_STATE_CONFLICT', 'PURCHASE_VISIT_PASSED', 'PURCHASE_DEPOSIT_PAID'].includes(errorCode(error))
/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F08 */
export const policyChanged = (error) => errorCode(error) === 'DEPOSIT_POLICY_CHANGED'

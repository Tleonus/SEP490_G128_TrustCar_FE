import { countReviewed, findItemErrors, reviewChecklist } from './photoReviewRules'
import { ROLES } from '../../constants/roles'
import { hasAnyRole, rolesOf } from '../../utils/roles'
import { isDecisionCancellable, ownWork } from './decisionRules'
import { priceError } from './fieldRules'

/** Câu chữ, nút và kiểm tra dữ liệu của hồ sơ bán xe. Hàm thuần, không gọi API. */

export const SELL_REQUEST_STATUS = Object.freeze({
  SUBMITTED: { label: 'Chờ tiếp nhận', tone: 'waiting' },
  IN_REVIEW: { label: 'Đang thẩm định', tone: 'waiting' },
  QUOTED: { label: 'Đã có giá tham khảo', tone: 'pass' },
  VISIT_SCHEDULED: { label: 'Đã hẹn mang xe đến', tone: 'pass' },
  REJECTED: { label: 'Showroom từ chối', tone: 'fail' },
  WITHDRAWN: { label: 'Khách đã dừng', tone: 'fail' },
  VISIT_MISSED: { label: 'Đã lỡ hẹn', staffLabel: 'Khách không đến', tone: 'fail' },
  INSPECTING: { label: 'Đang kiểm tra xe', staffLabel: 'Đang thẩm định lần 2', tone: 'waiting' },
  OFFERED: { label: 'Đã có giá mua', staffLabel: 'Chờ khách trả lời giá mua', tone: 'waiting' },
  SALE_AGREED: { label: 'Bạn đã đồng ý bán', staffLabel: 'Khách đồng ý bán, cần gửi Manager', tone: 'pass' },
  PURCHASE_REVIEW: { label: 'Bạn đã đồng ý bán', staffLabel: 'Chờ Manager duyệt mua', tone: 'waiting' },
  PURCHASE_APPROVED: { label: 'Showroom đồng ý mua xe', staffLabel: 'Đã duyệt mua', tone: 'pass' },
  CONSIGNMENT_REQUESTED: { label: 'Đang chuẩn bị hợp đồng', staffLabel: 'Chờ soạn hợp đồng ký gửi', tone: 'waiting' },
  CONTRACT_REVIEW: { label: 'Đang chuẩn bị hợp đồng', staffLabel: 'Chờ Manager duyệt hợp đồng', tone: 'waiting' },
  CONTRACT_APPROVED: { label: 'Hợp đồng đã sẵn sàng', staffLabel: 'Đã duyệt hợp đồng, chờ ký', tone: 'pass' },
  CONTRACT_SIGNED: { label: 'Đã ký hợp đồng', staffLabel: 'Đã ký, chờ ghi nhận tiền', tone: 'waiting' },
  AWAITING_HANDOVER: { label: 'Chờ bàn giao xe', staffLabel: 'Chờ nhận xe', tone: 'waiting' },
  HANDOVER_REVIEW: { label: 'Đang kiểm tra biên bản', staffLabel: 'Chờ Manager duyệt biên bản', tone: 'waiting' },
  CONSIGNMENT_ACTIVE: { label: 'Xe đang được ký gửi', staffLabel: 'Đang ký gửi', tone: 'pass' },
  RETURNED: { label: 'Đã trả xe', tone: 'fail' },
})

/** Chỉ xe để tại showroom mới có người nhận xe. */
export const isAtShowroom = ({ handoverHandler, contract }) => Boolean(handoverHandler) || contract?.terms?.location === 'AT_SHOWROOM'

/** Trạng thái chưa biết đến từ backend mới hơn, nên không đoán ý nghĩa. Có `atShowroom` thì nói thêm xe đang ở đâu. */
export function statusView(status, { staff = false, atShowroom } = {}) {
  const { label = 'Đang xử lý', staffLabel, tone } = SELL_REQUEST_STATUS[status] ?? {}
  if (staff && status === 'CONSIGNMENT_ACTIVE' && atShowroom !== undefined) {
    return { label: `${staffLabel}, ${atShowroom ? 'xe tại showroom' : 'khách giữ xe'}`, tone }
  }
  return { label: staff ? staffLabel ?? label : label, tone }
}

export const QUOTE_NOTICE = 'Giá tham khảo, chưa phải cam kết mua'
export const MAX_CHECKLIST_ITEMS = 50
export const MAX_TEXT_LENGTH = 1000
export const HANDLER_ROLES = Object.freeze([ROLES.INSPECTOR_STAFF, ROLES.MANAGER])

const ACTION_LABELS = {
  SUBMIT: 'Gửi hồ sơ',
  EDIT: 'Khách sửa hồ sơ',
  REQUEST_REAPPRAISAL: 'Khách yêu cầu thẩm định lại',
  CLAIM: 'Showroom tiếp nhận',
  SAVE_REVIEW: 'Lưu nháp thẩm định',
  QUOTE: 'Gửi giá tham khảo',
  REJECT: 'Showroom từ chối',
  REASSIGN: 'Giao lại hồ sơ',
  ACCEPT: 'Khách đồng ý, chốt ngày mang xe đến',
  RESCHEDULE: 'Đổi ngày mang xe đến',
  WITHDRAW: 'Khách dừng hồ sơ',
  ARRIVE: 'Khách mang xe đến',
  MISS_VISIT: 'Khách không đến theo hẹn',
  SAVE_INSPECTION: 'Lưu nháp thẩm định lần 2',
  DELAY_INSPECTION: 'Hẹn lại ngày có kết quả lần 2',
  OFFER: 'Gửi giá mua',
  RETURN_CAR: 'Showroom trả xe',
  SELL: 'Khách đồng ý bán',
  CONSIGN: 'Khách chọn ký gửi',
  DECLINE_OFFER: 'Khách không bán, nhận lại xe',
  CANCEL_DECISION: 'Showroom hủy câu trả lời ghi tại showroom',
  SEND_PURCHASE: 'Gửi Manager duyệt mua',
  APPROVE_PURCHASE: 'Showroom duyệt mua xe',
  REJECT_PURCHASE: 'Manager từ chối kết quả',
  CLAIM_CONTRACT: 'Nhận làm hợp đồng ký gửi',
  REASSIGN_CONTRACT: 'Giao lại hợp đồng',
  SAVE_CONTRACT: 'Lưu nháp hợp đồng',
  SUBMIT_CONTRACT: 'Gửi Manager duyệt hợp đồng',
  APPROVE_CONTRACT: 'Showroom duyệt hợp đồng ký gửi',
  REJECT_CONTRACT: 'Manager trả lại hợp đồng',
  REOPEN_CONTRACT: 'Mở lại hợp đồng để sửa',
  SIGN_CONTRACT: 'Hai bên đã ký hợp đồng',
  RECORD_PAYMENT: 'Ghi nhận khách nộp tiền',
  VOID_PAYMENT: 'Hủy ghi nhận tiền',
  STOP_CONTRACT: 'Showroom dừng ký gửi',
  CLAIM_HANDOVER: 'Nhận việc nhận xe',
  REASSIGN_HANDOVER: 'Giao lại việc nhận xe',
  SAVE_HANDOVER: 'Lưu nháp biên bản nhận xe',
  SUBMIT_HANDOVER: 'Gửi Manager duyệt biên bản',
  APPROVE_HANDOVER: 'Showroom xác nhận đã nhận xe',
  REJECT_HANDOVER: 'Manager trả lại biên bản',
}
export const actionLabel = (action) => ACTION_LABELS[action] ?? 'Cập nhật hồ sơ'

const NEXT_STEPS = {
  SUBMITTED: 'Showroom sẽ tiếp nhận và thẩm định thông tin xe. Trong lúc chờ, bạn vẫn sửa được hồ sơ.',
  IN_REVIEW: 'Nhân viên kiểm định đang xem hồ sơ. Kết quả sẽ hiện tại đây.',
  QUOTED: 'Xem kết quả, sau đó đồng ý và chọn ngày mang xe đến, yêu cầu thẩm định lại, hoặc dừng hồ sơ.',
  VISIT_SCHEDULED: 'Mang xe đến showroom đúng giờ hẹn. Buổi kiểm tra khoảng 2 giờ, bạn có kết quả và giá mua ngay trong ngày.',
  REJECTED: 'Hồ sơ đã kết thúc. Bạn có thể gửi hồ sơ khác khi thông tin xe thay đổi.',
  WITHDRAWN: 'Bạn đã dừng hồ sơ này.',
  VISIT_MISSED: 'Bạn đã lỡ hẹn. Hãy chọn lại ngày mang xe đến.',
  INSPECTING: 'Nhân viên đang kiểm tra xe tại showroom. Kết quả sẽ hiện tại đây.',
  OFFERED: 'Xem giá mua và kết quả kiểm tra, sau đó chọn bán, ký gửi hoặc nhận lại xe.',
  SALE_AGREED: 'Bạn đã đồng ý bán. Showroom đang xử lý, bạn chưa cần làm gì thêm.',
  PURCHASE_REVIEW: 'Bạn đã đồng ý bán. Showroom đang xử lý, bạn chưa cần làm gì thêm.',
  PURCHASE_APPROVED: 'Showroom đồng ý mua xe. Nhân viên sẽ liên hệ để làm hợp đồng mua bán.',
  CONSIGNMENT_REQUESTED: 'Showroom đang chuẩn bị hợp đồng ký gửi. Nhân viên bán hàng sẽ liên hệ với bạn.',
  CONTRACT_REVIEW: 'Showroom đang chuẩn bị hợp đồng ký gửi. Bạn chưa cần làm gì thêm.',
  CONTRACT_APPROVED: 'Hợp đồng đã sẵn sàng. Xem điều khoản bên dưới và đến showroom để ký.',
  CONTRACT_SIGNED: 'Hợp đồng đã ký. Showroom sẽ ghi nhận khi nhận được khoản tiền bạn nộp.',
  AWAITING_HANDOVER: 'Showroom đã nhận tiền. Bạn mang xe, chìa khóa và giấy tờ xe đến showroom để bàn giao.',
  HANDOVER_REVIEW: 'Showroom đã nhận xe và đang kiểm tra biên bản. Bạn chưa cần làm gì thêm.',
  CONSIGNMENT_ACTIVE: 'Showroom đã nhận tiền và đang tìm người mua. Bạn tiếp tục giữ xe.',
  RETURNED: 'Hồ sơ đã kết thúc, xe được trả lại bạn.',
}
/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F04
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F43
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F54
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F70
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F131
 */
export const customerNextStep = (status, { atShowroom = false, again = false, expired = false } = {}) => (
  expired ? 'Giá mua đã hết hạn giữ. Nếu vẫn muốn bán, hãy liên hệ showroom để nhận giá mới. Bạn vẫn chọn ký gửi hoặc nhận lại xe được.' :
    again ? 'Showroom đang thẩm định lại theo yêu cầu của bạn. Kết quả mới sẽ hiện tại đây.' :
    status === 'CONSIGNMENT_ACTIVE' && atShowroom ? 'Xe đang ở showroom và showroom đang tìm người mua.'
    : NEXT_STEPS[status] ?? 'Showroom đang xử lý hồ sơ của bạn.'
)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F117 */
export const reappraisalsLeft = ({ used = 0, max = 0 } = {}) => Math.max(max - used, 0)
export const isReappraising = ({ status, quote, quotes }) => status === 'IN_REVIEW' && Boolean(quote ?? quotes?.length)

const REASON_LENGTH = { min: 10, max: 1000 }
export function reasonError(value) {
  const { length } = value.trim()
  if (!length) return 'Nhập lý do bạn muốn thẩm định lại.'
  return length < REASON_LENGTH.min ? `Ghi rõ hơn, ít nhất ${REASON_LENGTH.min} ký tự.` : ''
}

/** Khách tự dừng được; sau khi ký hợp đồng thì không. */
const STOPPABLE_STATUSES = [
  'SUBMITTED', 'IN_REVIEW', 'QUOTED', 'VISIT_SCHEDULED', 'VISIT_MISSED', 'INSPECTING', 'OFFERED', 'SALE_AGREED',
  'PURCHASE_REVIEW', 'CONSIGNMENT_REQUESTED', 'CONTRACT_REVIEW', 'CONTRACT_APPROVED',
]
const SIGNED_STATUSES = ['CONTRACT_SIGNED', 'AWAITING_HANDOVER', 'HANDOVER_REVIEW', 'CONSIGNMENT_ACTIVE']

/** Khách chỉ sửa được khi showroom chưa tiếp nhận. */
export const canEditRequest = ({ status }) => status === 'SUBMITTED'

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F08
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F09
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F39
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F41
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F57
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F115
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F117
 */
export function customerActions({ status, visit, reappraisal }, now) {
  return {
    edit: canEditRequest({ status }),
    reappraise: status === 'QUOTED' && reappraisalsLeft(reappraisal) > 0,
    accept: status === 'QUOTED',
    reschedule: status === 'VISIT_MISSED'
      || (status === 'VISIT_SCHEDULED' && Boolean(visit) && now < Date.parse(visit.scheduledAt)),
    decide: status === 'OFFERED',
    withdraw: STOPPABLE_STATUSES.includes(status),
    askShowroom: SIGNED_STATUSES.includes(status),
  }
}

export const canHandleSellRequests = (user) => hasAnyRole(user, HANDLER_ROLES)

/** Từ khi có hợp đồng thì giao lại hợp đồng, không giao lại phần kiểm định. */
const INSPECTOR_STATUSES = [
  'IN_REVIEW', 'QUOTED', 'VISIT_SCHEDULED', 'VISIT_MISSED', 'INSPECTING', 'OFFERED', 'SALE_AGREED', 'PURCHASE_REVIEW', 'CONSIGNMENT_REQUESTED',
]

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F12
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F32
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F36
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F37
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F38
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F133
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F137
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F138
 */
export function staffActions(request, user) {
  const { status, assignee, purchase } = request
  const manager = rolesOf(user).includes(ROLES.MANAGER)
  const userId = String(user?._id ?? user?.id ?? '')
  const handler = manager || (canHandleSellRequests(user) && Boolean(userId) && assignee?.id === userId)
  return {
    claim: canHandleSellRequests(user) && status === 'SUBMITTED',
    review: handler && status === 'IN_REVIEW',
    quote: handler && ['IN_REVIEW', 'QUOTED'].includes(status),
    reject: handler && status === 'IN_REVIEW',
    reassign: manager && INSPECTOR_STATUSES.includes(status),
    recordVisit: handler && status === 'VISIT_SCHEDULED',
    inspect: handler && status === 'INSPECTING',
    recordDecision: handler && status === 'OFFERED',
    cancelDecision: manager && isDecisionCancellable(request),
    revise: handler && ['OFFERED', 'SALE_AGREED'].includes(status),
    returnCar: handler && (status === 'INSPECTING' || (status === 'SALE_AGREED' && purchase?.status === 'REJECTED')),
    sendPurchase: handler && status === 'SALE_AGREED',
    decidePurchase: manager && status === 'PURCHASE_REVIEW',
    approvePurchase: manager && status === 'PURCHASE_REVIEW' && !ownWork(request, userId),
  }
}

/** Phiếu có chữ ký của khách, nên nhân viên khác chỉ biết là đã ghi, không mở được ảnh. */
export function canReadSlips({ assignee }, user) {
  const userId = String(user?._id ?? user?.id ?? '')
  return rolesOf(user).includes(ROLES.MANAGER) || (canHandleSellRequests(user) && Boolean(userId) && assignee?.id === userId)
}

/** Bản nháp đang làm, hoặc báo giá gần nhất khi nhân viên muốn gửi lại giá. */
export function initialReview({ draft, quotes = [], assessment }) {
  const source = draft ?? quotes.at(-1)
  return {
    checklist: reviewChecklist(assessment?.photoReview, source?.checklist),
    note: source?.note ?? '',
    priceVnd: source?.priceVnd ?? null,
  }
}

export const reviewCommand = ({ checklist, note, priceVnd }, version) => ({
  version, checklist: checklist.map((item) => ({ ...item, note: item.note.trim() || null })), note: note.trim() || null, priceVnd,
})

/**
 * Lỗi phải sửa trước khi gửi kết quả cho khách; rỗng là gửi được.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F15
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F99
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F114
 */
export function findQuoteErrors({ checklist, priceVnd }) {
  const errors = {}
  const items = findItemErrors(checklist)
  const unanswered = checklist.length - countReviewed(checklist)
  const unexplained = Object.keys(items).length - unanswered
  if (!checklist.length) errors.checklist = 'Thêm ít nhất một mục kiểm tra.'
  else if (unanswered) errors.checklist = `Còn ${unanswered} mục chưa có điểm.`
  else if (unexplained) errors.checklist = `Còn ${unexplained} mục dưới 5 điểm chưa có ghi chú.`
  const wrongPrice = priceError(priceVnd, 'giá showroom mong muốn')
  if (wrongPrice) errors.priceVnd = wrongPrice
  return { ...errors, ...(Object.keys(items).length ? { items } : {}) }
}

const ERROR_TEXT = {
  VALIDATION_ERROR: 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.',
  REASON_REQUIRED: 'Vui lòng nhập lý do.',
  SELL_REQUEST_NOT_FOUND: 'Không tìm thấy hồ sơ bán xe.',
  ASSESSMENT_NOT_FOUND: 'Không tìm thấy phiếu tự đánh giá.',
  ASSESSMENT_NOT_SUBMITTED: 'Vui lòng nộp phiếu kiểm định trước khi gửi hồ sơ.',
  ASSESSMENT_PHOTOS_REQUIRED: 'Phiếu này còn thiếu ảnh bắt buộc nên chưa gửi bán được. Làm phiếu mới và chụp đủ ảnh theo hướng dẫn.',
  SELL_REQUEST_ALREADY_OPEN: 'Xe này đang có một hồ sơ chưa kết thúc. Mở mục Theo dõi hồ sơ để xem.',
  SELL_REQUEST_REFERENCE_CONFLICT: 'Lượt gửi này đã được dùng. Vui lòng gửi lại.',
  SELL_REQUEST_STATE_CONFLICT: 'Hồ sơ đã được thay đổi ở nơi khác. Tải lại để xem bản mới nhất.',
  SELL_REQUEST_ALREADY_CLAIMED: 'Showroom đã tiếp nhận hồ sơ nên không sửa được nữa.',
  REAPPRAISAL_LIMIT_REACHED: 'Hồ sơ này đã dùng hết lượt thẩm định lại. Hãy liên hệ showroom nếu cần trao đổi thêm.',
  QUOTE_VERSION_CHANGED: 'Showroom vừa cập nhật giá tham khảo. Vui lòng xem lại trước khi trả lời.',
  OFFER_VERSION_CHANGED: 'Showroom vừa cập nhật giá mua. Vui lòng xem lại rồi chọn lại.',
  OFFER_EXPIRED: 'Giá mua đã hết hạn giữ. Cần có giá mới trước khi đồng ý bán.',
  DECISION_SLIP_REQUIRED: 'Cần ảnh phiếu khách đã ký trước khi ghi câu trả lời.',
  VISIT_TIME_MISMATCH: 'Chưa tới thời điểm xác nhận. Vui lòng kiểm tra lại lịch hẹn.',
  SELF_APPROVAL_NOT_ALLOWED: 'Bạn là người lập nên không tự duyệt được. Cần Manager khác duyệt.',
  CONTRACT_PAGES_REQUIRED: 'Cần tải ảnh bản đã ký trước khi xác nhận.',
  PAYMENT_AMOUNT_MISMATCH: 'Số tiền không khớp khoản phải nộp trong hợp đồng.',
  HANDOVER_PHOTOS_REQUIRED: 'Biên bản còn thiếu ảnh bắt buộc hoặc ảnh bản ký.',
  HANDOVER_MISMATCH: 'Biên bản khác hợp đồng nên chưa duyệt được.',
  CONTRACT_ALREADY_SIGNED: 'Hợp đồng đã ký. Vui lòng liên hệ showroom.',
  SELL_REQUEST_LIMIT: 'Bạn đã gửi 10 hồ sơ trong 24 giờ. Vui lòng thử lại sau.',
  SELL_REQUEST_UNAVAILABLE: 'Hệ thống chưa thể xử lý hồ sơ bán xe. Vui lòng thử lại.',
}
export const errorCode = (error) => error?.response?.data?.code ?? null

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F19 */
export function sellRequestErrorText(error) {
  if (error?.response?.status === 403 && errorCode(error) !== 'SELF_APPROVAL_NOT_ALLOWED') return 'Tài khoản của bạn không có quyền thực hiện thao tác này.'
  if (!error?.response) return 'Không thể kết nối hệ thống. Kiểm tra mạng rồi thử lại.'
  return ERROR_TEXT[errorCode(error)] ?? 'Hệ thống chưa thể xử lý yêu cầu. Vui lòng thử lại.'
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F07
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F42
 */
export const priceChanged = (error) => ['QUOTE_VERSION_CHANGED', 'OFFER_VERSION_CHANGED'].includes(errorCode(error))
export const offerExpired = (error) => errorCode(error) === 'OFFER_EXPIRED'
export const needsFreshCopy = (error) => (
  priceChanged(error) || ['SELL_REQUEST_STATE_CONFLICT', 'SELL_REQUEST_ALREADY_CLAIMED', 'REAPPRAISAL_LIMIT_REACHED', 'CONTRACT_ALREADY_SIGNED'].includes(errorCode(error))
)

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

/**
 * Câu trả lời để hệ thống tính giá gợi ý, lấy từ phiếu đã nộp; null khi thiếu dữ liệu bắt buộc.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 */
export function estimateAnswers(form) {
  const fields = form?.fields ?? []
  const answers = form?.answers ?? {}
  const blank = (value) => value == null || (typeof value === 'string' && !value.trim())
  if (!fields.length || fields.some(({ id, required }) => required && blank(answers[id]))) return null
  if (form.status === 'BLOCKED' && form.reason !== 'VALUATION_INPUT_REQUIRED') return null
  return Object.fromEntries(fields.filter(({ id }) => id in answers).map(({ id }) => [id, blank(answers[id]) ? null : answers[id]]))
}

const wholeNumber = new Intl.NumberFormat('vi-VN')
export const formatRange = ({ minVnd, maxVnd }) => (
  minVnd === maxVnd ? `${wholeNumber.format(minVnd)}\u00a0₫` : `${wholeNumber.format(minVnd)} – ${wholeNumber.format(maxVnd)}\u00a0₫`
)

/**
 * Kết quả mới có một giá; báo giá cũ vẫn hiện khoảng giá đã gửi.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F111
 */
export const quotePrice = ({ priceVnd, range }) => (priceVnd == null ? formatRange(range) : `${wholeNumber.format(priceVnd)}\u00a0₫`)

/** Mức chênh so với giá khách mong muốn; null khi thiếu một trong hai giá. */
export function priceGap(desiredVnd, showroomVnd) {
  if (!desiredVnd || showroomVnd == null) return null
  const differenceVnd = showroomVnd - desiredVnd
  return { differenceVnd, percent: Math.round((Math.abs(differenceVnd) * 1000) / desiredVnd) / 10 }
}

export const vehicleTitle = ({ make, model } = {}) => {
  if (!make || !model) return make || model || 'Xe chưa có tên'
  return model.toLowerCase().startsWith(`${make.toLowerCase()} `) ? model : `${make} ${model}`
}

export const vehicleFacts = ({ variant, year, mileage } = {}) => [
  variant, year, Number.isFinite(mileage) ? `${wholeNumber.format(mileage)} km` : null,
].filter(Boolean).join(' · ')

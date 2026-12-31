import { formatPrice } from '../../utils/format'

/** Câu chữ và kiểm tra của phần cọc. Mọi mốc giờ lấy từ chính sách backend trả, không tự tính. */

/** Khớp MAX_DAYS_BEFORE_VISIT của backend, chỉ để báo sớm; backend vẫn kiểm tra khi nhận cọc. */
const MAX_DAYS_BEFORE_VISIT = 7
const DAY_MS = 86400000
const METHODS = { VNPAY: 'VNPay', MANUAL: 'Chuyển khoản hoặc tiền mặt' }
export const depositMethodLabel = (method) => METHODS[method] ?? METHODS.MANUAL

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F22 */
export const isTooFarForDeposit = (policy, now) => Date.parse(policy.visitAt) - now > MAX_DAYS_BEFORE_VISIT * DAY_MS

/** Hẹn quá gần thì mốc báo hủy được hoàn cọc đã qua ngay lúc khách đọc chính sách, nên phải nói trước. */
export const isPastRefund = (policy, now) => Date.parse(policy.refundDeadline) <= now

export function amountError(amount, { minAmountVnd, maxAmountVnd }) {
  if (!Number.isSafeInteger(amount)) return 'Nhập số tiền cọc.'
  if (amount < minAmountVnd) return `Tiền cọc ít nhất ${formatPrice(minAmountVnd)}.`
  if (amount > maxAmountVnd) return `Tiền cọc nhiều nhất ${formatPrice(maxAmountVnd)}.`
  return ''
}

/**
 * Dấu đồng ý chỉ có giá trị cho đúng bản chính sách khách đang đọc.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F07
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F08
 */
export const canPay = ({ policy, agreedVersion, amount }) => agreedVersion === policy.version && !amountError(amount, policy)

/** Bản đã ký đúng chính sách đang áp dụng; chính sách đổi thì phải ký lại. */
export const signedSlips = ({ policySlips, policy }) => (policySlips ?? []).filter((slip) => slip.policyVersion === policy?.version)

/** @returns {Array<[string, string]>} Các dòng của biên nhận, dùng chung cho màn hình và bản in. */
export const receiptFacts = ({ receipt, request, formatTime }) => [
  ['Mã đặt cọc', receipt.code],
  ['Mã đơn mua', request.code],
  ['Xe', `${request.car.title} (${request.car.vehicleCode})`],
  ['Số tiền đã nhận', formatPrice(receipt.amountVnd)],
  ['Nhận lúc', formatTime(receipt.paidAt)],
  ['Cách trả', depositMethodLabel(receipt.method)],
  ...(receipt.reference ? [['Mã giao dịch', receipt.reference]] : []),
  ['Giữ xe đến', formatTime(receipt.holdUntil)],
  ...(request.refundableUntil ? [['Báo hủy được hoàn cọc trước', formatTime(request.refundableUntil)]] : []),
]

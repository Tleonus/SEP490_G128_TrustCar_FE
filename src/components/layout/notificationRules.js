import { SELL_CAR_PATH } from '../../router/paths'

const SELL_EVENTS = {
  CLAIM: 'Showroom đã tiếp nhận hồ sơ và đang thẩm định',
  QUOTE: 'Đã có kết quả thẩm định lần 1',
  REJECT: 'Showroom từ chối hồ sơ',
  OFFER: 'Đã có kết quả tại showroom và giá mua',
  DELAY_INSPECTION: 'Xe cần kiểm tra thêm, showroom đã hẹn ngày có kết quả',
  SELL: 'Showroom đã ghi bạn đồng ý bán xe theo phiếu bạn ký',
  CONSIGN: 'Showroom đã ghi bạn chọn ký gửi theo phiếu bạn ký',
  DECLINE_OFFER: 'Showroom đã ghi bạn không bán xe theo phiếu bạn ký',
  CANCEL_DECISION: 'Showroom đã hủy câu trả lời ghi tại showroom, mời bạn trả lời lại',
  MISS_VISIT: 'Bạn đã lỡ hẹn, hãy chọn lại ngày',
  APPROVE_PURCHASE: 'Showroom đồng ý mua xe',
  APPROVE_CONTRACT: 'Hợp đồng ký gửi đã sẵn sàng để ký',
  RECORD_PAYMENT: 'Showroom đã nhận khoản tiền bạn nộp',
  VOID_PAYMENT: 'Showroom đã hủy một ghi nhận tiền',
  APPROVE_HANDOVER: 'Showroom đã xác nhận nhận xe',
  RETURN_CAR: 'Showroom trả xe và kết thúc hồ sơ',
  STOP_CONTRACT: 'Showroom dừng ký gửi',
}

const PURCHASE_EVENTS = {
  CONFIRM: 'Showroom đã xác nhận lịch xem xe, mời bạn chọn cọc hoặc không cọc',
  CREATE_FOR_CUSTOMER: 'Showroom đã tạo đơn mua xe giúp bạn',
  CANCEL: 'Đơn mua xe đã hủy',
  DEPOSIT_PAID: 'Showroom đã nhận tiền cọc và giữ xe cho bạn',
  DEPOSIT_ENDED: 'Lượt giữ xe của bạn đã kết thúc',
  DEPOSIT_REVIEW: 'Khoản cọc của bạn đang được showroom kiểm tra',
  DEPOSIT_REFUNDED: 'Showroom đã hoàn tiền cọc',
}

/** Hồ sơ bán xe và đơn mua xe có mã sự kiện trùng tên, nên phải xét `kind` trước. */
const KINDS = {
  SELL: { events: SELL_EVENTS, other: 'Hồ sơ bán xe có cập nhật', link: (id) => `${SELL_CAR_PATH}?ho-so=${id}` },
  PURCHASE: { events: PURCHASE_EVENTS, other: 'Đơn mua xe có cập nhật', link: (id) => `/don-mua/${id}` },
}
const kindOf = ({ kind }) => KINDS[kind] ?? KINDS.SELL

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F12 */
export const notificationText = (item) => kindOf(item).events[item.event] ?? kindOf(item).other
export const notificationLink = (item) => kindOf(item).link(encodeURIComponent(item.requestId))
export const badgeText = (count) => (count > 9 ? '9+' : String(count))

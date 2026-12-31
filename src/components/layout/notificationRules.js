import { SELL_CAR_PATH } from '../../router/paths'

const EVENTS = {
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

export const notificationText = ({ event }) => EVENTS[event] ?? 'Hồ sơ bán xe có cập nhật'
export const notificationLink = ({ requestId }) => `${SELL_CAR_PATH}?ho-so=${encodeURIComponent(requestId)}`
export const badgeText = (count) => (count > 9 ? '9+' : String(count))

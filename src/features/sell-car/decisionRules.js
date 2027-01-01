/** Quy tắc của phần nhân viên ghi câu trả lời khách ký tại showroom. Hàm thuần, không gọi API. */

export const MAX_SLIPS = 3
export const SLIP_ITEM = Object.freeze({ id: 'SLIP', label: 'Phiếu đã ký' })

/** Câu chữ nói về khách, vì người đọc là nhân viên. */
export const STAFF_CHOICES = Object.freeze([
  { value: 'SELL', label: 'Đồng ý bán', result: 'Hồ sơ chuyển sang bước gửi Manager duyệt mua.' },
  { value: 'CONSIGN', label: 'Muốn ký gửi', result: 'Hồ sơ chuyển sang nhân viên bán hàng để làm hợp đồng ký gửi.' },
  { value: 'DECLINE', label: 'Không bán, nhận lại xe', result: 'Hồ sơ kết thúc. Nhớ trả xe, chìa khóa và giấy tờ cho khách.' },
])
export const staffChoice = (choice) => STAFF_CHOICES.find(({ value }) => value === choice)

export const isShowroomAnswer = (decision) => decision?.channel === 'SHOWROOM'
export const slipRoom = (slips, pending) => Math.max(0, MAX_SLIPS - slips.length - pending.length)

/**
 * Vì sao chưa ghi được câu trả lời; rỗng là ghi được.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F134
 */
export function recordBlocker({ choice, slips, pending, uploading, expired }) {
  if (uploading) return 'Đang gửi ảnh phiếu. Chờ gửi xong rồi ghi.'
  if (pending.length) return 'Có ảnh phiếu chưa gửi được. Thử lại hoặc bỏ ảnh đó.'
  if (!slips.length) return 'Cần ảnh phiếu khách đã ký.'
  if (!choice) return 'Chọn câu trả lời của khách, đúng như trên phiếu.'
  if (choice === 'SELL' && expired) return 'Giá đã hết hạn giữ. Gửi giá mới rồi mời khách trả lời lại.'
  return ''
}

/**
 * Chỉ câu trả lời ghi tại showroom, khi chưa có việc nào dựa vào nó. Backend kiểm tra lại.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F138
 */
export function isDecisionCancellable({ status, decision, contractHandler }) {
  if (!isShowroomAnswer(decision) || contractHandler) return false
  return ['SALE_AGREED', 'CONSIGNMENT_REQUESTED'].includes(status) || (status === 'RETURNED' && decision.choice === 'DECLINE')
}

/**
 * Vì sao Manager này không tự duyệt được; rỗng là duyệt được.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F137
 */
export function ownWork({ offers = [], decision }, userId) {
  if (offers.at(-1)?.offeredBy?.id === userId) return 'Bạn đã lập đề nghị mua này. Cần Manager khác duyệt.'
  if (decision?.recordedBy?.id === userId) return 'Bạn đã ghi câu trả lời thay khách. Cần Manager khác duyệt.'
  return ''
}

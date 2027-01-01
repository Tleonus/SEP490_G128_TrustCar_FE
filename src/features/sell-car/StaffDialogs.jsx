import { fetchStaffUsers } from '../user-management/api/userManagementApi'
import { ReasonModal, ReassignModal } from './ActionDialogs'
import { CONTRACT_ROLES } from './contractRules'
import { carWasReceived, HANDOVER_ROLES } from './handoverRules'
import { contractApi, decisionApi, handoverApi, staffSellRequestApi } from './sellRequestApi'
import { HANDLER_ROLES } from './sellRequestRules'

/** Các thao tác bắt buộc có lý do. `call` là API, `done` là câu báo khi xong. */
const REASON_DIALOGS = {
  reject: {
    title: 'Từ chối hồ sơ?', okText: 'Từ chối hồ sơ', text: 'Khách sẽ thấy lý do này. Hồ sơ đã từ chối không mở lại được.',
    call: staffSellRequestApi.reject, done: 'Đã từ chối hồ sơ.',
  },
  returnCar: {
    title: 'Trả xe và kết thúc hồ sơ?', okText: 'Trả xe', text: 'Khách sẽ thấy lý do này. Hồ sơ đã kết thúc không mở lại được.',
    call: staffSellRequestApi.returnCar, done: 'Đã trả xe và kết thúc hồ sơ.',
  },
  rejectPurchase: {
    title: 'Từ chối kết quả thẩm định?', okText: 'Từ chối kết quả',
    text: 'Chỉ nhân viên thấy lý do này. Hồ sơ về lại người phụ trách để sửa giá, gửi lại hoặc trả xe.',
    call: staffSellRequestApi.rejectPurchase, done: 'Đã trả kết quả về người phụ trách.',
  },
  cancelDecision: {
    title: 'Hủy câu trả lời đã ghi?', okText: 'Hủy câu trả lời',
    text: 'Dùng khi nhân viên ghi sai. Hồ sơ quay về chờ khách trả lời giá mua và khách được báo. Ảnh phiếu cũ vẫn giữ trong lịch sử, lý do chỉ nhân viên thấy.',
    call: decisionApi.cancel, done: 'Đã hủy câu trả lời. Hồ sơ đang chờ khách trả lời lại.',
  },
  rejectContract: {
    title: 'Trả lại hợp đồng để sửa?', okText: 'Trả lại hợp đồng',
    text: 'Người phụ trách sẽ thấy lý do này và sửa lại điều khoản. Khách không thấy.',
    call: contractApi.reject, done: 'Đã trả hợp đồng về người phụ trách.',
  },
  reopenContract: {
    title: 'Mở lại hợp đồng để sửa?', okText: 'Mở lại để sửa',
    text: 'Bản đã duyệt không còn hiệu lực và ảnh bản ký đã tải sẽ bị xóa. Hợp đồng cần Manager duyệt lại, bản đã in không dùng được nữa.',
    call: contractApi.reopen, done: 'Đã mở lại hợp đồng để sửa.',
  },
  stopContract: {
    title: 'Dừng ký gửi và kết thúc hồ sơ?', okText: 'Dừng ký gửi', text: 'Khách sẽ thấy lý do này và nhận email. Hồ sơ đã kết thúc không mở lại được.',
    call: contractApi.stop, done: 'Đã dừng ký gửi và kết thúc hồ sơ.',
    warn: (request) => carWasReceived(request) && 'Xe có thể đang ở showroom theo biên bản nhận xe. Nhớ trả xe, chìa khóa và giấy tờ cho khách.',
  },
  voidPayment: {
    title: 'Hủy ghi nhận khoản tiền này?', okText: 'Hủy ghi nhận',
    text: 'Dùng khi ghi sai. Khoản này vẫn nằm trong lịch sử, hồ sơ quay về bước chờ ghi nhận tiền. Hệ thống không hoàn tiền cho khách.',
    call: contractApi.voidPayment, done: 'Đã hủy ghi nhận tiền.',
    warn: (request) => carWasReceived(request) && 'Xe có thể đang ở showroom theo biên bản nhận xe. Hủy ghi nhận tiền không phải là trả xe.',
  },
  rejectHandover: {
    title: 'Trả lại biên bản nhận xe?', okText: 'Trả lại biên bản',
    text: 'Người nhận xe sẽ thấy lý do này, sửa lại, in và ký lại với khách. Khách không thấy lý do.',
    call: handoverApi.reject, done: 'Đã trả biên bản về người nhận xe.',
  },
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F16
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F69
 */
export function ReasonDialog({ name, ...props }) {
  const dialog = REASON_DIALOGS[name]
  return dialog ? <ReasonModal dialog={dialog} {...props} /> : null
}

const loadStaff = (roles) => ({ signal }) => fetchStaffUsers({ roles: roles.join(','), isActive: true, limit: 100 }, signal)
const REASSIGN_DIALOGS = {
  reassign: {
    title: 'Giao lại hồ sơ', okText: 'Giao hồ sơ', load: loadStaff(HANDLER_ROLES), current: ({ assignee }) => assignee,
    call: staffSellRequestApi.reassign, done: 'Đã giao lại hồ sơ.',
  },
  reassignContract: {
    title: 'Giao lại hợp đồng', okText: 'Giao hợp đồng', load: loadStaff(CONTRACT_ROLES), current: ({ contractHandler }) => contractHandler,
    call: contractApi.reassign, done: 'Đã giao lại hợp đồng.',
  },
  reassignHandover: {
    title: 'Giao việc nhận xe', okText: 'Giao việc', load: loadStaff(HANDOVER_ROLES), current: ({ handoverHandler }) => handoverHandler,
    call: handoverApi.reassign, done: 'Đã giao việc nhận xe.',
  },
}

export function ReassignDialog({ name, ...props }) {
  const dialog = REASSIGN_DIALOGS[name]
  return dialog ? <ReassignModal dialog={dialog} {...props} /> : null
}

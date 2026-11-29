import { ADMIN_PATHS } from '../../../router/paths'

// Các giai đoạn kiểm định theo trạng thái xe (CarStatus) của backend.
// Mỗi thẻ dẫn sang màn đang xử lý giai đoạn đó: kho xe (xe mới nhập), hàng đợi kiểm định
// /admin/inspection (bản nháp, đang kiểm định, không đạt) và danh sách chứng nhận.
export const DASHBOARD_STAGES = [
  { status: 'INCOMING', label: 'Mới nhập', hint: 'Chưa mở biên bản kiểm định', color: 'blue' },
  { status: 'DRAFT', label: 'Bản nháp', hint: 'Hồ sơ xe chưa hoàn tất', color: 'default' },
  { status: 'UNDER_INSPECTION', label: 'Đang kiểm định', hint: 'Biên bản đang điền, chưa gửi', color: 'blue' },
  { status: 'REJECTED', label: 'Không đạt', hint: 'Cần kiểm định lại hoặc gỡ xe', color: 'red' },
  { status: 'APPROVED_CPO', label: 'Đã cấp CPO', hint: 'Xe đã có chứng nhận', color: 'green' },
]

// Xe còn việc kiểm định phải làm; danh sách "chờ lâu nhất" lấy từ các trạng thái này.
export const PENDING_STATUSES = ['INCOMING', 'DRAFT', 'UNDER_INSPECTION', 'REJECTED']

export const OLDEST_PENDING_LIMIT = 5

export function getStageLink(status) {
  if (status === 'INCOMING') return `${ADMIN_PATHS.inventory}?status=INCOMING`
  if (status === 'APPROVED_CPO') return ADMIN_PATHS.cpoCertificates
  return `${ADMIN_PATHS.inspection}?status=${status}`
}

export function getInspectionDetailLink(carId) {
  return `${ADMIN_PATHS.inspection}/${encodeURIComponent(carId)}`
}

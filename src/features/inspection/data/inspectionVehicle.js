import { getCarTitle } from '../../../utils/car'

export const QUEUE_STATUS = {
  NEW: { label: 'Mới nhập', color: 'default', startLabel: 'Bắt đầu kiểm định' },
  FAILED: { label: 'Không đạt', color: 'error', startLabel: 'Kiểm định lại' },
  IN_PROGRESS: { label: 'Đang kiểm định', color: 'processing', openLabel: 'Tiếp tục kiểm định' },
  PENDING_APPROVAL: { label: 'Chờ xử lý phiếu cũ', color: 'warning', openLabel: 'Xem hồ sơ' },
}

export function getInspectionCarTitle(car) {
  return getCarTitle(car).replace(/\s*·\s*(?:Đang chấm|Đang kiểm định|Chờ duyệt|Không đạt|CPO v\d+)(?=\s|$)/giu, '').trim()
}

export function getQueueStatus(car) {
  if (car.openInspection?.status === 'PENDING_APPROVAL') return QUEUE_STATUS.PENDING_APPROVAL
  if (car.openInspection?.status === 'DRAFT') return QUEUE_STATUS.IN_PROGRESS
  if (car.inspectionStatus === 'IN_PROGRESS') return { label: 'Cần kiểm tra dữ liệu', color: 'warning' }
  return QUEUE_STATUS[car.inspectionStatus] ?? { label: 'Chưa xác định', color: 'default' }
}

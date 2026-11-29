import { getAdminCars } from '../../../services/adminCarService'
import { OLDEST_PENDING_LIMIT, PENDING_STATUSES } from '../constants/inspectionDashboardConstants'

// Đếm bằng một request limit=1 cho mỗi trạng thái: chỉ cần meta.total.
export async function countCarsByStatus(status) {
  const { total } = await getAdminCars({ status, limit: 1 })
  return total
}

// Xe nhập sớm nhất trong số xe còn việc kiểm định, để xử lý theo thứ tự.
export async function listOldestPendingCars() {
  const params = new URLSearchParams({
    limit: OLDEST_PENDING_LIMIT,
    sortBy: 'createdAt',
    sortDir: 'asc',
  })
  PENDING_STATUSES.forEach((status) => params.append('status', status))
  const { items } = await getAdminCars(params)
  return items
}

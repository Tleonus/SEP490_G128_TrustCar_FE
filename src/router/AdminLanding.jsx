import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { DESK_ROLES, ROLES } from '../constants/roles'
import { hasAnyRole } from '../utils/roles'
import { ADMIN_PATHS } from './paths'

/**
 * Trang đích của khu quản trị, chọn theo vai trò thay vì luôn mở dashboard
 * doanh thu (dashboard cần dữ liệu lead/bán hàng — kiểm định viên không có).
 *
 *  - Kiểm định viên thuần  → hàng chờ kiểm định
 *  - Nhân viên bán hàng / admin / tài khoản kiêm nhiệm → tổng quan kinh doanh
 */
export default function AdminLanding() {
  const user = useAuthStore((state) => state.user)
  const isInspectionCrew = hasAnyRole(user, [ROLES.INSPECTOR_STAFF]) && !hasAnyRole(user, DESK_ROLES)

  return <Navigate to={isInspectionCrew ? ADMIN_PATHS.inspection : ADMIN_PATHS.overview} replace />
}

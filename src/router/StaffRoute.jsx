import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { hasAnyRole } from '../utils/roles'

// Trang nghiệp vụ showroom (tổng quan, kho xe, bán hàng, chat, cọc, lịch lái thử, dịch vụ, blog):
// BE chỉ cho ADMIN + SALES_STAFF. Kiểm định viên mở link trực tiếp thì về trang đích của mình
// (/admin → hàng chờ kiểm định) thay vì thấy trang toàn lỗi 403. BE vẫn kiểm quyền cuối cùng.
const STAFF_ROLES = ['ADMIN', 'SALES_STAFF']

export default function StaffRoute({ children }) {
  const user = useAuthStore((state) => state.user)
  if (!hasAnyRole(user, STAFF_ROLES)) return <Navigate to="/admin" replace />
  return children
}

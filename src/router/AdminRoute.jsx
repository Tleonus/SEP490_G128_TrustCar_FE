import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../store/useAuthStore'
import { canEnterAdminArea, canOpenAdminPath, DELIVERY_HOME } from '../utils/roles'

// MANAGER, SALES_STAFF và INSPECTOR_STAFF đều có quyền đọc trong khu quản trị
// (inspection:read / car:read); DELIVERY_STAFF chỉ mở được yêu cầu bán xe, trang khác đưa về đó.
// BE vẫn kiểm quyền cuối cùng.
export default function AdminRoute({ children }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const user = useAuthStore((state) => state.user)
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/dang-nhap" state={{ from: location }} replace />
  }

  // KAN-93: kiểm tra toàn bộ roleNames, không chỉ role chính.
  if (!canEnterAdminArea(user)) {
    return <Navigate to="/" replace />
  }
  if (!canOpenAdminPath(user, location.pathname)) return <Navigate to={DELIVERY_HOME} replace />

  return children
}

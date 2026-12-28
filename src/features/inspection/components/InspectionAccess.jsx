import { Alert, Skeleton } from 'antd'
import { ErrorState } from '../../../components/common/StateBlock'
import { useInspectionAccess } from '../hooks/useInspectionAccess'

/**
 * Chỉ kiểm định viên (hoặc tài khoản có cả role INSPECTOR_STAFF) mới mở được khu kiểm
 * định CPO. Menu bên trái đã ẩn mục này với nhân viên bán hàng và quản trị thuần;
 * guard này chặn nốt trường hợp gõ tay URL, để người dùng thấy thông báo rõ ràng
 * thay vì một trang trắng đầy lỗi 403 từ API.
 *
 * Backend vẫn là nơi kiểm quyền cuối cùng (inspection:read / inspection:write).
 */
export default function InspectionAccess({ children }) {
  const access = useInspectionAccess()

  if (access.loading) return <Skeleton active aria-label="Đang kiểm tra quyền kiểm định" />
  if (access.error) return <ErrorState message={access.error} onRetry={access.retry} />
  if (!access.read) {
    return <Alert type="warning" showIcon title="Tài khoản này không có quyền lập biên bản kiểm định CPO." />
  }
  return children
}

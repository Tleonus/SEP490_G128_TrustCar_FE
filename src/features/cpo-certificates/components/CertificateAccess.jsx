import { Alert, Skeleton } from 'antd'
import { ErrorState } from '../../../components/common/StateBlock'
import { useInspectionAccess } from '../../inspection/hooks/useInspectionAccess'

export default function CertificateAccess({ children }) {
  const access = useInspectionAccess()
  if (access.loading) return <Skeleton active aria-label="Đang kiểm tra quyền xem chứng nhận" />
  if (access.error) return <ErrorState message={access.error} onRetry={access.retry} />
  if (!access.certificates) return <Alert type="warning" showIcon title="Tài khoản chưa có quyền xem chứng nhận CPO." />
  return children
}

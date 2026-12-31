import { ArrowLeftOutlined } from '@ant-design/icons'
import { Alert } from 'antd'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ErrorState, LoadingState } from '../../components/common/StateBlock'
import { ROLES } from '../../constants/roles'
import { useCarDetail } from '../../hooks/useCarDetail'
import { useAuthStore } from '../../store/useAuthStore'
import ContactPanel from '../sell-car/ContactPanel'
import DetailLayout from '../sell-car/DetailLayout'
import { Section } from '../sell-car/SellCarCommon'
import { toCarItem } from '../test-drive-booking/utils/carSelection'
import PurchaseForm from './PurchaseForm'
import { PurchaseCar } from './PurchaseParts'
import sell from '../sell-car/SellCar.module.css'

/**
 * Trang gửi đơn mua một chiếc xe: /xe/:stockCode/mua. PrivateRoute bắt đăng nhập trước nên khách không mất nội dung đã nhập.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F01
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F02
 */
export default function PurchasePage() {
  const { stockCode } = useParams()
  const navigate = useNavigate()
  const roleName = useAuthStore((state) => state.user?.roleName)
  const { car, loading, error, notFound } = useCarDetail(stockCode)
  if (loading) return <LoadingState text="Đang tải thông tin xe…" />
  const item = toCarItem(car)
  if (error || !item) {
    return <ErrorState message={notFound || !error ? 'Xe này không còn mở bán hoặc đang được khách khác đặt cọc.' : error}
      onRetry={notFound || !error ? undefined : () => window.location.reload()} />
  }
  return (
    <div className={sell.shell}>
      <header className={sell.intro}>
        <Link className={sell.backLink} to={`/xe/${encodeURIComponent(stockCode)}`}><ArrowLeftOutlined /> Quay lại trang xe</Link>
        <h1>Mua xe này</h1>
        <p>Chọn giờ đến xem xe và gửi đơn. Showroom sẽ liên hệ để xác nhận.</p>
      </header>
      <DetailLayout side={<>
        <Section title="Xe bạn chọn"><PurchaseCar car={{ ...item, imageUrl: item.image, priceVnd: car.price }} /></Section>
        <ContactPanel />
      </>}>
        {roleName === ROLES.CUSTOMER
          ? <PurchaseForm key={item.id} car={item} onSent={({ id }) => navigate(`/don-mua/${id}`, { replace: true, state: { sent: true } })} />
          : <Alert showIcon type="warning" title="Chỉ tài khoản khách hàng gửi được đơn mua"
            description="Nhân viên tạo đơn giúp khách ở trang Đơn mua xe trong khu quản trị." />}
      </DetailLayout>
    </div>
  )
}

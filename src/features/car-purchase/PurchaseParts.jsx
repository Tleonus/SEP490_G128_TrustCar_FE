import { Alert, Button, Tag } from 'antd'
import { CarOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import { cdnImage, ImageWidth } from '../../utils/cdnImage'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'
import { purchaseErrorText, statusView } from './purchaseRules'

export function PurchaseStatusTag({ status, staff = false }) {
  const { label, tone } = statusView(status, { staff })
  return <Tag className={sell.status} data-status={tone}>{label}</Tag>
}

/** `car` là ảnh chụp thông tin xe lưu trong đơn, hoặc xe đang mở bán. */
export function PurchaseCar({ car, children }) {
  return (
    <div className={styles.car}>
      <span className={styles.carPhoto}>
        {car.imageUrl ? <img src={cdnImage(car.imageUrl, ImageWidth.CARD)} alt="" /> : <CarOutlined aria-hidden="true" />}
      </span>
      <div>
        <strong>{car.title}</strong>
        <span>Mã xe {car.vehicleCode}</span>
        <span className={styles.carPrice}>{formatPrice(car.priceVnd)}</span>
        {children}
      </div>
    </div>
  )
}

export function PurchaseLoadError({ error, onRetry }) {
  return <Alert showIcon type="error" title={purchaseErrorText(error)} action={<Button size="small" onClick={onRetry}>Thử lại</Button>} />
}

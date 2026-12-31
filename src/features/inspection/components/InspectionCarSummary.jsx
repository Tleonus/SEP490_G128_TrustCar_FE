/**
 * KAN-55 – Khối thông tin tổng quan xe trên màn lập biên bản.
 * Tái sử dụng helper sẵn có: getCarTitle/getCoverImage (utils/car) và format* (utils/format).
 */

import { Descriptions, Tag } from 'antd'
import { getCoverImage } from '../../../utils/car'
import { formatMileage } from '../../../utils/format'
import { TEMPLATE_LABELS } from '../data/inspectionForm'
import { getInspectionCarTitle } from '../data/inspectionVehicle'
import { CAR_STATUS_META } from '../constants/inspectionConstants'
import styles from '../styles/InspectionDetailPage.module.css'
import { cdnImage, ImageWidth } from '../../../utils/cdnImage'

export default function InspectionCarSummary({ car, templateKey, children }) {
  if (!car) return null
  const cover = getCoverImage(car)
  const image = typeof cover === 'string' ? cover : cover?.url
  const statusMeta = CAR_STATUS_META[car.status] || { label: car.status, color: 'default' }
  const fuel = TEMPLATE_LABELS[car.fuelType ?? templateKey] ?? car.fuelType
  const title = getInspectionCarTitle(car) || 'Xe kiểm định'

  return (
    <section className={styles.summary} aria-labelledby="car-summary-title">
      {image && <div className={styles.summaryMedia}>
        <img src={cdnImage(image, ImageWidth.CARD)} alt={title} className={styles.summaryImage} />
      </div>}

      <div className={styles.summaryBody}>
        <header className={styles.summaryHead}>
          <div>
            <h1 id="car-summary-title" className={styles.summaryTitle}>{title}</h1>
            <p className={styles.summaryCode}>
              {car.vehicleCode ? <>Mã xe <strong>{car.vehicleCode}</strong></> : <>ID xe <strong>{car._id}</strong></>}
            </p>
          </div>
          {statusMeta.label && <Tag color={statusMeta.color} className={styles.statusTag}>{statusMeta.label}</Tag>}
        </header>

        <Descriptions
          size="small"
          colon={false}
          styles={{ label: { color: 'var(--color-text-secondary)' } }}
          column={{ xs: 1, sm: 2, lg: 3 }}
          className={styles.summaryFacts}
          items={[
            { key: 'fuel', label: 'Nhiên liệu', children: fuel },
            { key: 'year', label: 'Năm sản xuất', children: car.year },
            { key: 'mileage', label: 'Số km trên hồ sơ', children: Number.isFinite(car.mileage) ? formatMileage(car.mileage) : null },
            { key: 'vin', label: 'VIN', children: car.vin },
            { key: 'plate', label: 'Biển số', children: car.licensePlate },
          ].filter(({ children }) => children != null && children !== '')}
        />
        {children}
      </div>
    </section>
  )
}

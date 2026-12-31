import { Link } from 'react-router-dom'
import { CalendarOutlined, DashboardOutlined, SafetyCertificateFilled, ThunderboltOutlined } from '@ant-design/icons'
import { formatPrice, formatMileage } from '../../utils/format'
import { getCarTitle, getCoverImage, getCarPriceComparison } from '../../utils/car'
import { BODY_TYPE_LABEL, FUEL_TYPE_LABEL, TRANSMISSION_LABEL, labelOf } from '../../utils/constants'
import styles from './CarCard.module.css'
import CompareCardFrame from '../../features/vehicle-compare/components/CompareCardFrame'
import SaveCarButton from '../../features/saved-cars/components/SaveCarButton'
import { cdnImage, cdnSrcSet, ImageWidth } from '../../utils/cdnImage'

export default function CarCard({ car }) {
  const carId = car.vehicleCode || car.stock_code || car._id || car.id
  const title = getCarTitle(car)
  const image = getCoverImage(car)
  const imageUrl = typeof image === 'string' ? image : image?.image_url || image?.url
  const bodyType = car.bodyType ?? car.model?.body_type
  const fuelType = car.fuelType ?? car.fuel_type
  const priceComp = getCarPriceComparison(car)

  return (
    <CompareCardFrame car={car}>
      <Link to={`/xe/${encodeURIComponent(carId)}`} className={styles.card}>
        <div className={styles.imgWrap}>
          {imageUrl && <img src={cdnImage(imageUrl, ImageWidth.CARD)} srcSet={cdnSrcSet(imageUrl, ImageWidth.CARD)} alt={title} loading="lazy" decoding="async" className={styles.img} />}
          {bodyType && <span className={styles.badge}>{labelOf(BODY_TYPE_LABEL, bodyType.toUpperCase())}</span>}
          {car.cpoCertificateId && (
            <span className={styles.cpoBadge} title={`Chứng nhận ${car.cpoCertificateId}`}>
              <SafetyCertificateFilled /> CPO
            </span>
          )}
        </div>
        <div className={styles.body}>
          <h3 className={styles.title}>{title}</h3>
          <div className={styles.priceRow}>
            <div className={styles.priceGroup}>
              <div className={styles.price}>{formatPrice(car.price ?? car.listed_price ?? car.listedPrice)}</div>
              {priceComp && (
                <div className={styles.oldPriceWrap}>
                  <del className={styles.oldPrice} title="Giá xe mới lăn bánh tham khảo">
                    {formatPrice(priceComp.newCarPrice)}
                  </del>
                  <span className={styles.saveTag}>Tiết kiệm {priceComp.savingPercent}%</span>
                </div>
              )}
            </div>
            <SaveCarButton car={car} variant="card" />
          </div>
          <div className={styles.meta}>
            <span><CalendarOutlined /> {car.year ?? car.manufacturing_year}</span>
            <span><DashboardOutlined /> {formatMileage(car.mileage ?? car.mileage_km)}</span>
            <span><ThunderboltOutlined /> {labelOf(FUEL_TYPE_LABEL, fuelType?.toUpperCase())}</span>
          </div>
          <div className={styles.footer}>
            <span>{labelOf(TRANSMISSION_LABEL, car.transmission?.toUpperCase())}</span>
            <span>{car.vehicleCode || car.stock_code}</span>
          </div>
        </div>
      </Link>
    </CompareCardFrame>
  )
}

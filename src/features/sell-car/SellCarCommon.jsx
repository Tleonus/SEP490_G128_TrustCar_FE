import { useEffect, useState } from 'react'
import { CameraOutlined, CloseOutlined, PlusOutlined } from '@ant-design/icons'
import { Image, Tag } from 'antd'
import { ACCEPTED_IMAGE_TYPES, MAX_FILE_BYTES } from '../car-images/constants/carImageConstants'
import { validateImageFiles } from '../car-images/utils/validateImageFiles'
import { formatMileage, formatPrice } from '../../utils/format'
import { photoSlots, dashboardSlot, statusLabels } from './sellCarMock'
import styles from './SellCar.module.css'

const wholeNumber = new Intl.NumberFormat('vi-VN')
const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

export function Timestamp({ value }) {
  return <time dateTime={value}>{dateTime.format(new Date(value))}</time>
}

export function PriceRange({ range }) {
  return <>{wholeNumber.format(range[0])} - {formatPrice(range[1])}</>
}

export function StatusTag({ status }) {
  return <Tag className={styles.status} data-status={status}>{statusLabels[status]}</Tag>
}

export function Section({ title, description, icon, children, className = '' }) {
  return (
    <section className={`${styles.panel} ${className}`}>
      <div className={styles.sectionHeading}>
        {icon && <span className={styles.sectionIcon} aria-hidden="true">{icon}</span>}
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

export function Field({ label, id, required, error, children }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}{required && <span className={styles.required} aria-hidden="true"> *</span>}</label>
      {children}
      {error && <small className={styles.errorText} id={`${id}-error`}>{error}</small>}
    </div>
  )
}

function usePhotoUrl(photo) {
  const blob = photo?.file
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!blob) return undefined
    const url = URL.createObjectURL(blob)
    const frame = requestAnimationFrame(() => setPreview({ blob, url }))
    return () => {
      cancelAnimationFrame(frame)
      URL.revokeObjectURL(url)
    }
  }, [blob])
  return photo?.url || (preview?.blob === blob ? preview?.url : undefined)
}

export function Photo({ photo, label, zoom = false, loading }) {
  const url = usePhotoUrl(photo)
  if (!url) return <span className={styles.photoPlaceholder}><CameraOutlined aria-hidden="true" /></span>
  if (zoom) return <Image src={url} alt={label} width="100%" rootClassName={styles.zoomPhoto} />
  return <img src={url} alt={label} loading={loading} />
}

export function PhotoInput({ slot, photo, onChange, disabled, invalid }) {
  const [error, setError] = useState('')
  const inputId = `sell-photo-${slot.id}`
  function chooseFile(event) {
    const { accepted, errors } = validateImageFiles(event.target.files, { maxSelectable: 1 })
    event.target.value = ''
    setError(errors[0] || '')
    if (accepted[0]) onChange({ name: accepted[0].name, file: accepted[0] })
  }

  return (
    <div className={styles.photoField}>
      <div className={styles.upload} data-invalid={invalid || Boolean(error)} data-filled={Boolean(photo)}>
        <input
          type="file" id={inputId} accept={ACCEPTED_IMAGE_TYPES} onChange={chooseFile} disabled={disabled}
          aria-label={photo ? `Thay ${slot.label.toLowerCase()}` : `Tải ${slot.label.toLowerCase()}`}
          aria-invalid={invalid || Boolean(error)} aria-describedby={error ? `${inputId}-error` : undefined}
        />
        <label htmlFor={inputId} className={styles.uploadTarget}>
          {photo ? <Photo photo={photo} label={slot.label} /> : (
            <span className={styles.uploadPrompt}><PlusOutlined aria-hidden="true" /><span>Chọn ảnh</span></span>
          )}
        </label>
        {photo && (
          <button
            type="button" className={styles.removePhoto} disabled={disabled}
            aria-label={`Xóa ${slot.label.toLowerCase()}`}
            onClick={() => { setError(''); onChange(null) }}
          >
            <CloseOutlined />
          </button>
        )}
      </div>
      <div className={styles.photoLabel}>{slot.label}<span className={styles.required} aria-hidden="true"> *</span></div>
      {photo?.name && <small className={styles.photoName} title={photo.name}>{photo.name}</small>}
      {error && <small id={`${inputId}-error`} className={styles.errorText} role="alert">{error}</small>}
    </div>
  )
}

export function PhotoHint() {
  return <p className={styles.hint}>JPG, PNG hoặc WebP · Tối đa {MAX_FILE_BYTES / (1024 * 1024)} MB mỗi ảnh</p>
}

export function VehicleSummary({ vehicle }) {
  return (
    <dl className={styles.definitionGrid}>
      <div><dt>Hãng / dòng xe</dt><dd>{[vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Chưa khai'}</dd></div>
      <div><dt>Năm sản xuất</dt><dd>{vehicle.year || 'Chưa khai'}</dd></div>
      <div><dt>Số km đã đi</dt><dd>{formatMileage(vehicle.mileage === '' ? null : vehicle.mileage)}</dd></div>
      {vehicle.variant && <div><dt>Phiên bản</dt><dd>{vehicle.variant}</dd></div>}
      {vehicle.location && <div><dt>Tỉnh / thành phố</dt><dd>{vehicle.location}</dd></div>}
    </dl>
  )
}

export function PhotoGallery({ photos }) {
  const present = [...photoSlots, dashboardSlot].filter(({ id }) => photos[id])
  if (!present.length) return <p>Khách hàng chưa tải ảnh.</p>
  return (
    <Image.PreviewGroup>
      <div className={styles.galleryGrid}>
        {present.map(({ id, label }) => (
          <figure className={styles.galleryItem} data-featured={id === 'front'} key={id}>
            <Photo photo={photos[id]} label={label} zoom />
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    </Image.PreviewGroup>
  )
}

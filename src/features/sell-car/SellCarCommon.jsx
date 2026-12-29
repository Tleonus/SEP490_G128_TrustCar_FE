import { useEffect, useState } from 'react'
import { CameraOutlined } from '@ant-design/icons'
import { Alert, Button, Image, InputNumber, Tag } from 'antd'
import { statusView } from './sellRequestRules'
import styles from './SellCar.module.css'

const dateTime = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
})

export function Timestamp({ value }) {
  return <time dateTime={value}>{dateTime.format(new Date(value))}</time>
}

/** `staff` đổi sang câu chữ dành cho nhân viên; `atShowroom` nói thêm xe đang ở đâu khi đã ký gửi. */
export function StatusTag({ status, staff = false, atShowroom }) {
  const { label, tone } = statusView(status, { staff, atShowroom })
  return <Tag className={styles.status} data-status={tone}>{label}</Tag>
}

/**
 * Hạn trả kết quả lần 1 và nhãn quá hạn, chỉ khi hồ sơ còn chờ kết quả.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F119
 */
export function DueTag({ request }) {
  const { status, reviewDueAt, overdue } = request
  if (!reviewDueAt || !['SUBMITTED', 'IN_REVIEW'].includes(status)) return null
  if (overdue) return <Tag className={styles.status} data-status="fail">Quá hạn từ <Timestamp value={reviewDueAt} /></Tag>
  return <small>Hạn trả kết quả <Timestamp value={reviewDueAt} /></small>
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

/** Ô nhập số tiền VND, hiện dấu chấm ngăn cách hàng nghìn. */
export function PriceInput({ id, value, disabled, invalid = false, onChange }) {
  return (
    <InputNumber id={id} size="large" className={styles.fullWidth} min={1} precision={0} controls={false} suffix="₫"
      value={value} disabled={disabled} onChange={onChange} status={invalid ? 'error' : undefined}
      aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
      formatter={(next) => (next ? String(next).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '')}
      parser={(next) => next?.replace(/\D/g, '') ?? ''} />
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
  return preview?.blob === blob ? preview?.url : undefined
}

export function Photo({ photo, label }) {
  const url = usePhotoUrl(photo)
  if (!url) return <span className={styles.photoPlaceholder}><CameraOutlined aria-hidden="true" /></span>
  return <Image src={url} alt={label} width="100%" rootClassName={styles.zoomPhoto} />
}

/**
 * Phiếu nộp trước khi có quy định ảnh thì không sửa được, nên khách phải làm phiếu mới.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F29
 */
export function PhotosRequiredAlert({ waiting, onRestart }) {
  return (
    <Alert showIcon type="warning" title="Phiếu này chưa đủ ảnh bắt buộc nên chưa gửi được"
      description="Showroom nay cần 10 ảnh bắt buộc để thẩm định. Phiếu đã nộp không sửa được, hãy làm phiếu mới và chụp ảnh theo hướng dẫn."
      action={<Button type="primary" disabled={waiting} onClick={onRestart}>Làm phiếu mới</Button>} />
  )
}

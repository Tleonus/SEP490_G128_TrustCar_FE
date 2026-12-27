import { useSyncExternalStore } from 'react'
import { CameraOutlined } from '@ant-design/icons'
import { Progress } from 'antd'
import PhotoField from './PhotoField'
import { photoProgress } from './photoRules'
import { Section } from './SellCarCommon'
import { usePhotoUploads } from './usePhotoUploads'
import styles from './PhotoSection.module.css'

const PREPARATION = [
  'Rửa xe hoặc lau sạch bụi, đỗ chỗ bằng phẳng và thoáng.',
  'Chụp ban ngày, tránh ngược sáng. Lau ống kính.',
  'Cầm ngang điện thoại, không dùng filter, không chỉnh sửa ảnh.',
  'Không để người, giấy tờ cá nhân lọt vào ảnh.',
]

const TOUCH = '(pointer: coarse)'
function watchTouch(onChange) {
  const query = window.matchMedia(TOUCH)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F20
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F21
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F25
 */
export default function PhotoSection({ fields, answers, assessmentId, missing, disabled, ensureDraft, onAdded, onRemoved, onBusyChange }) {
  const touch = useSyncExternalStore(watchTouch, () => window.matchMedia(TOUCH).matches)
  const uploads = usePhotoUploads({ ensureDraft, onAdded, onRemoved, onBusyChange })
  const progress = photoProgress(fields, answers)
  const list = (required) => (
    <ul className={styles.cards}>
      {fields.filter((field) => field.required === required).map((field) => (
        <PhotoField key={field.id} field={field} answers={answers} uploads={uploads} assessmentId={assessmentId}
          missing={missing.includes(field.id)} disabled={disabled} touch={touch} />
      ))}
    </ul>
  )
  return (
    <Section title="Ảnh xe" icon={<CameraOutlined />} description="Chụp theo từng hướng dẫn dưới đây để nhân viên thẩm định đúng tình trạng xe.">
      <div className={styles.preparation}>
        <h3>Chuẩn bị trước khi chụp</h3>
        <ul>{PREPARATION.map((tip) => <li key={tip}>{tip}</li>)}</ul>
      </div>
      <div className={styles.progress}>
        <strong role="status">{progress.text}</strong>
        <Progress percent={Math.round((progress.done / Math.max(progress.total, 1)) * 100)} showInfo={false} aria-hidden="true" />
      </div>
      <h3 className={styles.groupTitle}>Ảnh bắt buộc</h3>
      {list(true)}
      <h3 className={styles.groupTitle}>Ảnh gửi thêm, không bắt buộc</h3>
      <p className={styles.groupNote}>Gửi thêm các ảnh này giúp nhân viên đánh giá sát hơn.</p>
      {list(false)}
    </Section>
  )
}

import { CameraOutlined } from '@ant-design/icons'
import { photoNoteOf } from './assessmentRules'
import OtherPhotos from './OtherPhotos'
import PhotoField from './PhotoField'
import { isPhotoField, photoProgress } from './photoRules'
import { Section } from './SellCarCommon'
import styles from './PhotoSection.module.css'
import { fieldsOfStep, STEP } from './wizardSteps'

const PREPARATION = [
  'Rửa xe hoặc lau sạch bụi, đỗ chỗ bằng phẳng và thoáng.',
  'Chụp ban ngày, tránh ngược sáng. Lau ống kính.',
  'Cầm ngang điện thoại, không dùng filter, không chỉnh sửa ảnh.',
  'Không để người, giấy tờ cá nhân lọt vào ảnh.',
]
const TEXTS = {
  [STEP.OUTSIDE]: { title: 'Ảnh ngoài xe và khoang máy', description: 'Mỗi mục cần ít nhất một ảnh, chụp theo hướng dẫn.' },
  [STEP.INSIDE]: { title: 'Ảnh trong xe', description: 'Mỗi mục cần ít nhất một ảnh, chụp theo hướng dẫn.' },
  [STEP.EXTRA]: { title: 'Ảnh gửi thêm', description: 'Không bắt buộc. Gửi thêm giúp nhân viên đánh giá sát hơn.' },
}

/**
 * Ảnh của một bước. Hàng đợi gửi ảnh nằm ở form, nên đổi bước không làm mất ảnh gửi lỗi.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F20
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F21
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F25
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F109
 */
export default function PhotoSection({ stepId, fields, form, uploads, assessmentId, disabled, touch }) {
  const { answers, missing, change } = form
  const listed = fieldsOfStep(stepId, fields, answers).filter((field) => isPhotoField(field) && !field.slot)
  const progress = photoProgress(listed, answers)
  const extra = stepId === STEP.EXTRA
  return (
    <Section {...TEXTS[stepId]} icon={<CameraOutlined />}>
      {!extra && <>
        <details className={styles.preparation} open={stepId === STEP.OUTSIDE}>
          <summary>Chuẩn bị trước khi chụp</summary>
          <ul>{PREPARATION.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        </details>
        <p className={styles.count} role="status">{progress.text}</p>
      </>}
      <ul className={styles.cards}>
        {listed.map((field) => (
          <PhotoField key={field.id} field={field} answers={answers} uploads={uploads} assessmentId={assessmentId}
            missing={missing.includes(field.id)} disabled={disabled} touch={touch}
            note={photoNoteOf(fields, field.id)} onNote={(id, value) => change({ [id]: value })} />
        ))}
      </ul>
      {extra && <OtherPhotos fields={fields} form={form} uploads={uploads} assessmentId={assessmentId} disabled={disabled} touch={touch} />}
    </Section>
  )
}

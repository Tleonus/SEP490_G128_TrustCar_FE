import { useState } from 'react'
import { Button, Input } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { reviewItemId } from './photoReviewRules'
import { PhotoGroup } from './PrivatePhoto'
import { StaffPhoto } from './StaffPhotos'
import ScorePicker from './ScorePicker'
import { needsReason } from './scoreRules'
import { MAX_TEXT_LENGTH } from './sellRequestRules'
import styles from './PhotoReview.module.css'
import shared from './SellCar.module.css'

/** Mỗi ảnh chỉ tải một lần: ảnh đang xem hiện lớn, các ảnh còn lại là ô nhỏ để chuyển. */
function ReviewPhotos({ requestId, label, photoIds }) {
  const [current, setCurrent] = useState(photoIds[0])
  return (
    <PhotoGroup>
      <div className={styles.photos}>
        {photoIds.map((id, index) => (
          <div key={id} className={styles.photo} data-current={id === current}>
            <StaffPhoto size="view" requestId={requestId} photoId={id} label={`${label}, ảnh ${index + 1}`} />
            {id !== current && <button type="button" className={styles.pick} aria-label={`Xem lớn ảnh ${index + 1} của ${label}`} onClick={() => setCurrent(id)} />}
          </div>
        ))}
        {photoIds.length > 1 && <small className={styles.position}>Ảnh {photoIds.indexOf(current) + 1}/{photoIds.length}</small>}
      </div>
    </PhotoGroup>
  )
}

function Reference({ lookFor, reported, declared, customerNote }) {
  return (
    <>
      <p className={styles.caption}>Điểm cần nhìn</p>
      <ul className={styles.lookFor}>{lookFor.map((text) => <li key={text}>{text}</li>)}</ul>
      {(reported.length > 0 || declared || customerNote) && <dl className={styles.reported}>
        {customerNote && <div><dt>Ghi chú ảnh của khách</dt><dd>{customerNote}</dd></div>}
        {declared && <div><dt>Khách khai</dt><dd>{declared}</dd></div>}
        {reported.map(({ label, result, note }) => (
          <div key={label}><dt>Khách ghi về “{label}”</dt><dd>{[result, note].filter(Boolean).join('. ')}</dd></div>
        ))}
      </dl>}
    </>
  )
}

/**
 * Một mục chấm ở lần 1. Có `photo` thì ảnh khách gửi nằm cạnh phần chấm; không có thì là mục nhân viên
 * tự thêm và bỏ được.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F92
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F93
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F94
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F96
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F112
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F125
 */
export default function PhotoReviewItem({ item, photo, declared, requestId, error, disabled, onChange, onRemove }) {
  const fieldId = reviewItemId(item.id)
  return (
    <li id={fieldId} className={styles.item} data-invalid={Boolean(error)} data-photo={Boolean(photo)} tabIndex={-1} role="group"
      aria-labelledby={`${fieldId}-label`} aria-describedby={error ? `${fieldId}-error` : undefined}>
      {photo && <ReviewPhotos requestId={requestId} label={item.label} photoIds={photo.photoIds} />}
      <div className={styles.verdict}>
        <div className={styles.head}>
          <h3 id={`${fieldId}-label`}>{item.label}</h3>
          {onRemove && <Button type="text" icon={<DeleteOutlined />} aria-label={`Bỏ mục ${item.label}`} disabled={disabled} onClick={onRemove} />}
        </div>
        {photo && <Reference lookFor={photo.lookFor} reported={photo.reported} declared={declared} customerNote={photo.customerNote} />}
        <ScorePicker label={item.label} value={item} allowVisit disabled={disabled} onChange={onChange} />
        <Input.TextArea aria-label={`Ghi chú: ${item.label}`} autoSize={{ minRows: 1, maxRows: 6 }} maxLength={MAX_TEXT_LENGTH} value={item.note}
          placeholder={needsReason(item) ? 'Ghi rõ vì sao dưới 5 điểm, khách sẽ đọc được' : 'Ghi chú cho khách (không bắt buộc)'} disabled={disabled}
          status={error && needsReason(item) ? 'error' : undefined} onChange={(event) => onChange({ note: event.target.value })} />
        {error && <small id={`${fieldId}-error`} className={shared.errorText}>{error}</small>}
      </div>
    </li>
  )
}

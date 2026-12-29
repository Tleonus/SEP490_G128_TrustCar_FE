import { useCallback, useRef, useState } from 'react'
import { Button, Image, Input, Radio, Tag } from 'antd'
import { CameraOutlined, DeleteOutlined, FormOutlined, PictureOutlined, ReloadOutlined } from '@ant-design/icons'
import { INSPECTION_RESULTS, inspectionFieldId, MAX_ITEM_PHOTOS, photoRoom, photosOfItem } from './inspectionRules'
import { PHOTO_TYPES } from './photoRules'
import { Photo } from './SellCarCommon'
import { checklistResultLabel, MAX_TEXT_LENGTH } from './sellRequestRules'
import { useLoad } from './useLoad'
import styles from './Inspection.module.css'
import shared from './SellCar.module.css'

const ACCEPT = PHOTO_TYPES.join(',')
const toneOf = (result) => ({ PASS: 'pass', FAIL: 'fail' })[result]

function ResultTag({ result }) {
  return <Tag className={shared.status} data-status={toneOf(result)}>{checklistResultLabel(result)}</Tag>
}

/** Ảnh chỉ đọc được qua API có đăng nhập. `read` là hàm của phía khách hoặc phía nhân viên. */
function InspectionPhoto({ read, requestId, photoId, label }) {
  const load = useCallback((options) => read(requestId, photoId, options), [read, requestId, photoId])
  const { data, error, reload } = useLoad(load)
  if (error) return <Button size="small" onClick={reload}>Tải lại ảnh</Button>
  return <Photo photo={data && { file: data }} label={label} />
}

/** Kết quả đã chốt: mục không đạt có ghi chú, ảnh nằm ngay dưới từng mục. */
export function InspectionResults({ items, photos, requestId, read }) {
  return (
    <Image.PreviewGroup>
      <ul className={styles.results}>
        {items.map((item) => {
          const own = photosOfItem(photos, item.id)
          return (
            <li key={item.id}>
              <div className={styles.resultHead}><span>{item.label}</span><ResultTag result={item.result} /></div>
              {item.note && <p className={shared.longText}>{item.note}</p>}
              {own.length > 0 && <div className={styles.thumbs}>
                {own.map(({ id }, index) => (
                  <InspectionPhoto key={id} read={read} requestId={requestId} photoId={id} label={`${item.label}, ảnh ${index + 1}`} />
                ))}
              </div>}
            </li>
          )
        })}
      </ul>
    </Image.PreviewGroup>
  )
}

function PendingPhoto({ item, label, disabled, uploads }) {
  const failed = item.status === 'failed'
  return (
    <div className={styles.photo} data-failed={failed}>
      <div className={styles.frame} data-failed={failed}>
        <img src={item.url} alt={failed ? '' : label} />
        {!failed && <span role="status">{item.status === 'sending' ? 'Đang gửi…' : 'Chờ gửi'}</span>}
      </div>
      {failed && <>
        <p className={shared.errorText} role="alert">{item.message}</p>
        <div className={styles.photoActions}>
          {item.canRetry && <Button size="small" icon={<ReloadOutlined />} disabled={disabled} aria-label={`Thử lại ${label}`}
            onClick={() => uploads.retry(item.key)}>Thử lại</Button>}
          <Button size="small" aria-label={`Bỏ ${label}`} disabled={disabled} onClick={() => uploads.dismiss(item.key)}>Bỏ</Button>
        </div>
      </>}
    </div>
  )
}

/** Ảnh của một mục. Không có `uploads` thì chỉ để xem. */
export function ItemPhotos({ item, photos, requestId, read, uploads, disabled }) {
  const own = photosOfItem(photos, item.id)
  const pending = photosOfItem(uploads?.pending, item.id)
  if (!own.length && !pending.length) return null
  return (
    <div className={styles.thumbs}>
      {own.map(({ id }, index) => {
        const label = `ảnh ${index + 1} của ${item.label}`
        return (
          <div key={id} className={styles.photo}>
            <InspectionPhoto read={read} requestId={requestId} photoId={id} label={label} />
            {uploads && <Button size="small" icon={<DeleteOutlined />} loading={uploads.removing.includes(id)} disabled={disabled} aria-label={`Xóa ${label}`}
              onClick={() => uploads.remove(item.id, id)}>Xóa</Button>}
          </div>
        )
      })}
      {pending.map((photo, index) => (
        <PendingPhoto key={photo.key} item={photo} label={`ảnh ${own.length + index + 1} của ${item.label}`} disabled={disabled} uploads={uploads} />
      ))}
    </div>
  )
}

/**
 * Một mục kiểm tra: kết quả lần 1 ở cạnh, hai nút lớn để bấm khi đứng bên xe, ghi chú và ảnh mở khi cần.
 * Không có `uploads` nghĩa là ảnh đã gửi khách và không đổi được nữa.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F33
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F97
 */
export default function InspectionItem({ item, value, error, photos, requestId, read, uploads, disabled, onChange }) {
  const picker = useRef(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const fieldId = inspectionFieldId(`item-${item.id}`)
  const showNote = noteOpen || value.result === 'FAIL' || Boolean(value.note)
  const room = uploads ? photoRoom(photos, uploads.pending, item.id) : 0

  function choose(event) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    uploads.setError(item.id, files.length > room ? `Mỗi mục nhận tối đa ${MAX_ITEM_PHOTOS} ảnh nên chỉ lấy ${room} ảnh đầu.` : '')
    if (files.length) uploads.add(item.id, files.slice(0, room))
  }

  return (
    <li id={fieldId} className={styles.item} data-invalid={Boolean(error)} tabIndex={-1} role="group" aria-labelledby={`${fieldId}-label`}
      aria-describedby={error ? `${fieldId}-error` : undefined}>
      <div className={styles.itemHead}>
        <strong id={`${fieldId}-label`}>{item.label}</strong>
        <small>Lần 1: {item.firstResult ? checklistResultLabel(item.firstResult) : 'không kiểm tra'}</small>
      </div>
      {item.firstNote && <p className={shared.longText}>Ghi chú lần 1: {item.firstNote}</p>}
      <Radio.Group className={styles.choices} optionType="button" buttonStyle="solid" size="large" options={INSPECTION_RESULTS}
        aria-label={`Kết quả: ${item.label}`} value={value.result} disabled={disabled} onChange={(event) => onChange({ result: event.target.value })} />
      {showNote && <Input.TextArea aria-label={`Ghi chú: ${item.label}`} autoSize={{ minRows: 2, maxRows: 6 }} maxLength={MAX_TEXT_LENGTH}
        placeholder={value.result === 'FAIL' ? 'Ghi rõ chỗ không đạt, khách sẽ đọc được' : 'Ghi chú cho mục này'} value={value.note} disabled={disabled}
        status={error && value.result === 'FAIL' ? 'error' : undefined} onChange={(event) => onChange({ note: event.target.value })} />}
      {error && <small id={`${fieldId}-error`} className={shared.errorText}>{error}</small>}
      {uploads && <ItemPhotos item={item} photos={photos} requestId={requestId} read={read} uploads={uploads} disabled={disabled} />}
      {uploads?.errors[item.id] && <small className={shared.errorText} role="alert">{uploads.errors[item.id]}</small>}
      <div className={styles.itemActions}>
        {!showNote && <Button icon={<FormOutlined />} disabled={disabled} aria-label={`Thêm ghi chú cho ${item.label}`} onClick={() => setNoteOpen(true)}>Ghi chú</Button>}
        {uploads && <>
          <Button icon={room ? <CameraOutlined /> : <PictureOutlined />} disabled={disabled || !room} aria-label={`Thêm ảnh cho ${item.label}`}
            onClick={() => picker.current.click()}>{room ? 'Thêm ảnh' : 'Đã đủ ảnh'}</Button>
          <input ref={picker} hidden type="file" accept={ACCEPT} multiple onChange={choose} />
        </>}
      </div>
    </li>
  )
}

import { useRef } from 'react'
import { Button } from 'antd'
import { CameraOutlined, PictureOutlined } from '@ant-design/icons'
import { asPageFiles, PAGE_ITEM, PHOTO_ITEMS, photoItemId, roomFor } from './handoverRules'
import { ItemPhotos } from './InspectionItem'
import { PHOTO_TYPES } from './photoRules'
import { PhotoGroup } from './PrivatePhoto'
import { handoverApi } from './sellRequestApi'
import styles from './Handover.module.css'
import shared from './SellCar.module.css'

const ACCEPT = PHOTO_TYPES.join(',')

/**
 * Hai nút thêm ảnh của một mục: chụp ngay bằng camera sau, hoặc chọn ảnh có sẵn trong máy.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#NFR-F08
 */
export function AddPhotos({ item, files, uploads, disabled }) {
  const camera = useRef(null)
  const picker = useRef(null)
  const room = roomFor(item, files, uploads.pending)

  function choose(event) {
    const chosen = Array.from(event.target.files ?? [])
    event.target.value = ''
    uploads.setError(item.id, chosen.length > room ? `Mục này nhận tối đa ${item.max} ảnh nên chỉ lấy ${room} ảnh đầu.` : '')
    if (chosen.length) uploads.add(item.id, chosen.slice(0, room))
  }

  const input = { hidden: true, type: 'file', accept: ACCEPT, onChange: choose }
  return (
    <>
      {uploads.errors[item.id] && <small className={shared.errorText} role="alert">{uploads.errors[item.id]}</small>}
      {room ? <div className={styles.photoButtons}>
        <Button size="large" icon={<CameraOutlined />} disabled={disabled} aria-label={`Chụp ảnh ${item.label}`} onClick={() => camera.current.click()}>Chụp ảnh</Button>
        <Button size="large" icon={<PictureOutlined />} disabled={disabled} aria-label={`Chọn ảnh ${item.label} từ máy`} onClick={() => picker.current.click()}>Chọn ảnh</Button>
      </div> : <small>Đã đủ {item.max} ảnh</small>}
      <input ref={camera} {...input} capture="environment" />
      <input ref={picker} {...input} multiple />
    </>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F60 */
export default function HandoverPhotos({ request, uploads, disabled, missing }) {
  const { photos } = request.handover
  return (
    <ul className={styles.photoItems}>
      {PHOTO_ITEMS.map((item) => (
        <li key={item.id} id={photoItemId(item.id)} tabIndex={-1} className={styles.photoItem} data-invalid={missing === photoItemId(item.id)}>
          <strong>{item.label}{!item.optional && <span className={shared.required} aria-hidden="true"> *</span>}</strong>
          <small>{item.hint}</small>
          <ItemPhotos item={item} photos={photos} requestId={request.id} read={handoverApi.readPhoto} uploads={uploads} disabled={disabled} />
          <AddPhotos item={item} files={photos} uploads={uploads} disabled={disabled} />
        </li>
      ))}
    </ul>
  )
}

/** Ảnh xe đã chụp, chỉ để xem. `read` là hàm của phía khách hoặc phía nhân viên. */
export function HandoverGallery({ requestId, photos, read }) {
  return (
    <PhotoGroup>
      <ul className={styles.photoItems}>
        {PHOTO_ITEMS.filter(({ id }) => photos.some(({ itemId }) => itemId === id)).map((item) => (
          <li key={item.id} className={styles.photoItem}>
            <strong>{item.label}</strong>
            <ItemPhotos item={item} photos={photos} requestId={requestId} read={read} />
          </li>
        ))}
      </ul>
    </PhotoGroup>
  )
}

/** Trang đã ký. Không có `uploads` thì chỉ để xem. */
export function HandoverPages({ requestId, pages, uploads, disabled }) {
  return <ItemPhotos item={PAGE_ITEM} photos={asPageFiles(pages)} requestId={requestId} read={handoverApi.readPage} uploads={uploads} disabled={disabled} />
}

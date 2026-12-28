import { asPageFiles, PAGE_ITEM, photoItemId } from './handoverRules'
import { AddPhotos, HandoverPages } from './HandoverPhotos'
import HandoverPrint from './HandoverPrint'
import PrintButton from './PrintButton'
import { handoverApi } from './sellRequestApi'
import styles from './Handover.module.css'
import shared from './SellCar.module.css'

export function HandoverPrintButton({ requestId, ...props }) {
  return (
    <PrintButton label="In biên bản" read={() => handoverApi.readPrint(requestId)} {...props}>
      {(handover, done) => <HandoverPrint handover={handover} onDone={done} />}
    </PrintButton>
  )
}

/**
 * In biên bản rồi tải ảnh bản đã ký. `ready` là nội dung đã đủ và đã lưu.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F62
 */
export default function HandoverSigning({ request, ready, uploads, disabled, missing, onConflict, onFailure }) {
  const { pages } = request.handover
  const id = photoItemId(PAGE_ITEM.id)
  return (
    <div className={shared.stack}>
      <p>{ready ? 'In 2 bản khổ A4, hai bên ký rồi chụp rõ đủ các trang.' : 'Nhập đủ nội dung và lưu nháp thì mới in được.'}</p>
      <div><HandoverPrintButton requestId={request.id} disabled={disabled || !ready} onConflict={onConflict} onFailure={onFailure} /></div>
      <div id={id} tabIndex={-1} className={`${styles.photoItem} ${styles.pages}`} data-invalid={missing === id}>
        <strong>Ảnh bản đã ký<span className={shared.required} aria-hidden="true"> *</span></strong>
        <small>Tối đa {PAGE_ITEM.max} ảnh, có chữ ký hai bên.</small>
        <HandoverPages requestId={request.id} pages={pages} uploads={uploads} disabled={disabled} />
        <AddPhotos item={PAGE_ITEM} files={asPageFiles(pages)} uploads={uploads} disabled={disabled || !ready} />
      </div>
    </div>
  )
}

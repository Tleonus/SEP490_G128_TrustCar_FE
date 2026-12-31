import { useRef, useState } from 'react'
import { Alert, Button, Input, Modal } from 'antd'
import { CameraOutlined, CheckOutlined } from '@ant-design/icons'
import { findSignatureError, firstSigningDay, formatDay, MAX_PAGES, PAGE_ITEM } from './contractRules'
import { ItemPhotos } from './InspectionItem'
import { PHOTO_TYPES } from './photoRules'
import { Field } from './SellCarCommon'
import { contractApi } from './sellRequestApi'
import { useInspectionPhotos } from './useInspectionPhotos'
import { useLeaveWarning } from './useLeaveWarning'
import { vietnamDate } from './visitTime'
import styles from './Contract.module.css'
import shared from './SellCar.module.css'

const PAGES_API = { add: contractApi.addPage, remove: contractApi.removePage }
const LEAVE_TEXT = 'Có ảnh bản ký chưa gửi xong. Vẫn rời trang?'

/** Ảnh các trang đã ký. Không có `uploads` thì chỉ để xem. */
export function ContractPages({ requestId, pages, uploads = null, disabled }) {
  const photos = pages.map(({ id }) => ({ id, itemId: PAGE_ITEM.id }))
  return (
    <div className={styles.pagePhotos}>
      <ItemPhotos item={PAGE_ITEM} photos={photos} requestId={requestId} read={contractApi.readPage} uploads={uploads} disabled={disabled} />
    </div>
  )
}

/**
 * Tải ảnh bản đã ký rồi xác nhận. Sau khi xác nhận thì ảnh và điều khoản không đổi được nữa.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F50
 */
export default function ContractSigning({ request, busy, disabled, onSaved, onConflict, onSign }) {
  const picker = useRef(null)
  const [today] = useState(() => vietnamDate(Date.now()))
  const [signedOn, setSignedOn] = useState(today)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const uploads = useInspectionPhotos(request, { api: PAGES_API, onSaved, onConflict })
  const { pages, versions } = request.contract
  const { version: contractVersion } = versions.at(-1)
  const from = firstSigningDay(request.contract)
  const room = Math.max(0, MAX_PAGES - pages.length - uploads.pending.length)
  const waiting = uploads.pending.length > 0
  useLeaveWarning(waiting, LEAVE_TEXT)

  function choose(event) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    setError(files.length > room ? `Hợp đồng nhận tối đa ${MAX_PAGES} ảnh nên chỉ lấy ${room} ảnh đầu.` : '')
    if (files.length) uploads.add(PAGE_ITEM.id, files.slice(0, room))
  }

  function check() {
    const found = findSignatureError({ signedOn, pages: pages.length, today, from })
    setError(found)
    if (!found) setConfirming(true)
  }

  return (
    <div>
      <h3 className={styles.subtitle}>Tải bản đã ký</h3>
      <p>Chụp rõ đủ các trang, có chữ ký hai bên. Chỉ người phụ trách và Manager xem được ảnh này.</p>
      <div className={styles.pages}>
        <ContractPages requestId={request.id} pages={pages} uploads={uploads} disabled={disabled} />
        <Button icon={<CameraOutlined />} disabled={disabled || !room} onClick={() => picker.current.click()}>
          {room ? 'Thêm ảnh bản ký' : 'Đã đủ ảnh'}
        </Button>
        <input ref={picker} hidden type="file" accept={PHOTO_TYPES.join(',')} multiple onChange={choose} />
        {uploads.errors[PAGE_ITEM.id] && <small className={shared.errorText} role="alert">{uploads.errors[PAGE_ITEM.id]}</small>}
      </div>
      <div className={`${styles.form} ${styles.pagePhotos}`}>
        <Field id="contract-signed-on" label="Ngày ký" required>
          <Input id="contract-signed-on" type="date" size="large" min={from} max={today} value={signedOn} disabled={disabled}
            onChange={(event) => { setSignedOn(event.target.value); setError('') }} />
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
        {waiting && !uploads.busy && <Alert showIcon type="warning" title="Có ảnh chưa gửi được. Thử lại hoặc bỏ ảnh đó trước khi xác nhận." />}
      </div>
      <Button type="primary" icon={<CheckOutlined />} loading={busy === 'signContract'} disabled={(disabled || uploads.busy || waiting) && busy !== 'signContract'}
        onClick={check}>Xác nhận đã ký</Button>
      <Modal open={confirming} title="Xác nhận hợp đồng đã ký?" okText="Xác nhận đã ký" cancelText="Xem lại" onCancel={() => setConfirming(false)}
        onOk={() => { setConfirming(false); onSign({ version: request.version, contractVersion, signedOn }) }}>
        <p>Kiểm tra bản ký ghi đúng số <strong>{request.code}-{contractVersion}</strong>, đủ các trang và rõ chữ. Đã có {pages.length} ảnh, ký ngày {formatDay(signedOn)}.</p>
        <p>Sau bước này không đổi được ảnh và điều khoản. Khách không tự dừng hồ sơ được nữa.</p>
      </Modal>
    </div>
  )
}

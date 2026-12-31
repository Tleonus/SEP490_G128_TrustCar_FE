import { useState } from 'react'
import { Alert, Button, Modal } from 'antd'
import { EditOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import HandoverFields from './HandoverFields'
import HandoverPhotos from './HandoverPhotos'
import HandoverSigning from './HandoverSigning'
import { findHandoverErrors, findMissingFile, findShapeErrors, handoverContent, hasUnsavedHandover, initialHandover, PAGE_ITEM, signedOnOf } from './handoverRules'
import { handoverApi } from './sellRequestApi'
import { useInspectionPhotos } from './useInspectionPhotos'
import { focusField, useLeaveWarning } from './useLeaveWarning'
import contract from './Contract.module.css'
import shared from './SellCar.module.css'

const FILES_API = { add: handoverApi.addFile, remove: handoverApi.removeFile }
const LEAVE_TEXT = 'Nội dung hoặc ảnh biên bản chưa lưu sẽ mất. Vẫn rời trang?'
const SAVE_ID = 'handover-save'

/** Chỗ đầu tiên cần xử lý trước khi gửi, hoặc null. */
function findIssue(input, request) {
  const errors = findHandoverErrors(input, { now: Date.now(), signedOn: signedOnOf(request), comparison: request.handover.comparison })
  if (errors) return { errors, id: errors.first, text: 'Còn nội dung chưa đúng. Xem các ô được đánh dấu.' }
  if (hasUnsavedHandover(input, request)) return { id: SAVE_ID, text: 'Nội dung vừa sửa chưa lưu. Lưu nháp, in và ký trước khi gửi.' }
  return findMissingFile(request.handover)
}

/**
 * Lập biên bản: nhập nội dung, chụp ảnh, in, tải bản ký rồi gửi. Nội dung đang nhập và ảnh đã chọn được giữ khi lưu
 * lỗi, mất mạng hoặc hồ sơ được tải lại. Khi đã có bản ký thì phải xác nhận mới sửa được nội dung.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F60
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F63
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F64
 */
export default function HandoverEditor({ request, busy, disabled, onSave, onSubmit, onSaved, onConflict, onFailure }) {
  const [input, setInput] = useState(() => initialHandover(request))
  const [issue, setIssue] = useState(null)
  const [dialog, setDialog] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const uploads = useInspectionPhotos(request, { api: FILES_API, onSaved, onConflict })
  const { version, handover } = request
  const waiting = uploads.pending.length > 0
  const locked = disabled || uploads.busy
  const unsaved = hasUnsavedHandover(input, request)
  const signed = handover.pages.length > 0 || uploads.pending.some(({ itemId }) => itemId === PAGE_ITEM.id)
  const sealed = signed && !unlocked && !unsaved
  const ready = !unsaved && !findHandoverErrors(input, { signedOn: signedOnOf(request), comparison: handover.comparison })
  // Lưu nháp rồi mà số trên xe sai dạng thì chưa in được, nên chỉ ra ngay ô cần sửa.
  const errors = issue?.errors ?? (unsaved ? null : findShapeErrors(input, handover.comparison))
  useLeaveWarning(unsaved || waiting, LEAVE_TEXT)

  function change(values) {
    setInput((current) => ({ ...current, ...values }))
    setIssue(null)
  }

  function save() {
    setUnlocked(false)
    setIssue(null)
    onSave({ version, content: handoverContent(input) })
  }

  function check() {
    const found = findIssue(input, request)
    setIssue(found)
    if (found) requestAnimationFrame(() => focusField(found.id))
    else setDialog('submit')
  }

  return (
    <div>
      <div className={contract.groups}>
        {sealed && <Alert showIcon type="info" title="Nội dung đã được khóa vì đã có ảnh bản ký."
          description={<Button icon={<EditOutlined />} disabled={locked} onClick={() => setDialog('edit')}>Sửa nội dung</Button>} />}
        <HandoverFields input={input} errors={errors} comparison={handover.comparison} disabled={disabled || sealed} onChange={change} />
        <div>
          <h3 className={contract.subtitle}>Ảnh xe khi nhận</h3>
          <HandoverPhotos request={request} uploads={uploads} disabled={disabled} missing={issue?.id} />
        </div>
        <div>
          <h3 className={contract.subtitle}>In và ký</h3>
          <HandoverSigning request={request} ready={ready} uploads={uploads} disabled={disabled} missing={issue?.id} onConflict={onConflict} onFailure={onFailure} />
        </div>
        {issue && <Alert showIcon type="error" title={issue.text} />}
        {waiting && !uploads.busy && <Alert showIcon type="warning" title="Có ảnh chưa gửi được. Thử lại hoặc bỏ ảnh đó trước khi gửi duyệt." />}
      </div>
      <div className={shared.actions}>
        <span className={contract.saveState} role="status">{unsaved ? 'Có nội dung chưa lưu' : 'Đã lưu nháp'}</span>
        <div className={shared.endActions}>
          <Button id={SAVE_ID} size="large" icon={<SaveOutlined />} loading={busy === 'saveHandover'} disabled={(locked && busy !== 'saveHandover') || !unsaved} onClick={save}>Lưu nháp</Button>
          <Button size="large" type="primary" icon={<SendOutlined />} loading={busy === 'submitHandover'} disabled={(locked || waiting) && busy !== 'submitHandover'}
            onClick={check}>Gửi Manager duyệt</Button>
        </div>
      </div>
      <Modal open={dialog === 'edit'} title="Sửa nội dung đã ký?" okText="Sửa nội dung" cancelText="Giữ nguyên" onCancel={() => setDialog('')}
        onOk={() => { setDialog(''); setUnlocked(true) }}>
        <p>Khi lưu nội dung mới, ảnh bản ký đã tải sẽ bị xóa. Bạn phải in lại, hai bên ký lại rồi tải ảnh mới. Ảnh xe được giữ.</p>
      </Modal>
      <Modal open={dialog === 'submit'} title="Gửi biên bản cho Manager duyệt?" okText="Gửi duyệt" cancelText="Xem lại" onCancel={() => setDialog('')}
        onOk={() => { setDialog(''); onSubmit({ version }) }}>
        <p>Đã có {handover.photos.length} ảnh xe và {handover.pages.length} ảnh bản ký. Trong lúc chờ duyệt, bạn không sửa được.</p>
        {handover.comparison.some(({ result }) => result === 'MISMATCH') && <p>Biên bản đang khác hợp đồng nên Manager sẽ không duyệt được. Hãy báo Manager trước khi gửi.</p>}
      </Modal>
    </div>
  )
}

import { useRef, useState } from 'react'
import { Alert, Button, Input, Modal, Radio } from 'antd'
import { CameraOutlined, CheckOutlined, FormOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import { MAX_SLIPS, recordBlocker, SLIP_ITEM, slipRoom, STAFF_CHOICES, staffChoice } from './decisionRules'
import DecisionSlipPrint from './DecisionSlipPrint'
import { ItemPhotos } from './InspectionItem'
import { PHOTO_TYPES } from './photoRules'
import PrintButton from './PrintButton'
import { Field, Section } from './SellCarCommon'
import { decisionApi, readShowroom, staffSellRequestApi } from './sellRequestApi'
import { MAX_TEXT_LENGTH } from './sellRequestRules'
import { useInspectionPhotos } from './useInspectionPhotos'
import { useLeaveWarning } from './useLeaveWarning'
import { formatDate } from './visitTime'
import styles from './Contract.module.css'
import shared from './SellCar.module.css'

const SLIPS_API = { add: decisionApi.addSlip, remove: decisionApi.removeSlip }
const LEAVE_TEXT = 'Có ảnh phiếu chưa gửi xong. Vẫn rời trang?'

/** Bản in lấy hồ sơ mới nhất, nên giá trên phiếu luôn là giá đang có hiệu lực. */
async function readSlip(requestId) {
  const [request, showroom] = await Promise.all([staffSellRequestApi.get(requestId), readShowroom()])
  return { request, showroom }
}

function HoldNote({ offer }) {
  if (offer.expired) return <Alert showIcon type="warning" title={`Giá đã hết hạn giữ sau ngày ${formatDate(offer.validUntil)}`}
    description="Khách vẫn chọn ký gửi hoặc nhận lại xe được. Muốn bán thì bạn gửi giá mới trước." />
  return <p>Khách cần suy nghĩ thêm thì bạn chưa cần ghi gì. {offer.validUntil && <>Giá được giữ đến hết <strong>{formatDate(offer.validUntil)}</strong>. </>}
    Trong thời gian đó khách trả lời trên web, hoặc quay lại showroom ký phiếu.</p>
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F133 */
function SlipPhotos({ request, uploads, disabled }) {
  const picker = useRef(null)
  const { slips } = request
  const room = slipRoom(slips, uploads.pending)

  function choose(event) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    uploads.setError(SLIP_ITEM.id, files.length > room ? `Phiếu nhận tối đa ${MAX_SLIPS} ảnh nên chỉ lấy ${room} ảnh đầu.` : '')
    if (files.length) uploads.add(SLIP_ITEM.id, files.slice(0, room))
  }

  return (
    <div className={styles.pages}>
      <div className={styles.pagePhotos}>
        <ItemPhotos item={SLIP_ITEM} photos={slips.map(({ id }) => ({ id, itemId: SLIP_ITEM.id }))} requestId={request.id}
          read={decisionApi.readSlip} uploads={uploads} disabled={disabled} />
      </div>
      <Button icon={<CameraOutlined />} disabled={disabled || !room} onClick={() => picker.current.click()}>{room ? 'Thêm ảnh phiếu' : 'Đã đủ ảnh'}</Button>
      <input ref={picker} hidden type="file" accept={PHOTO_TYPES.join(',')} multiple onChange={choose} aria-label="Ảnh phiếu đã ký" />
      {uploads.errors[SLIP_ITEM.id] && <small className={shared.errorText} role="alert">{uploads.errors[SLIP_ITEM.id]}</small>}
    </div>
  )
}

/**
 * Khách trả lời ngay tại showroom: in phiếu, khách ký, chụp phiếu rồi ghi đúng ô khách đã đánh dấu.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F133
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F134
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F135
 */
export default function DecisionRecorder({ request, busy, disabled, onSaved, onConflict, onFailure, onRecord }) {
  const [choice, setChoice] = useState(null)
  const [reason, setReason] = useState('')
  const [confirming, setConfirming] = useState(false)
  const uploads = useInspectionPhotos(request, { api: SLIPS_API, onSaved, onConflict })
  const offer = request.offers.at(-1)
  const saving = busy === 'recordDecision'
  const blocker = recordBlocker({ choice, slips: request.slips, pending: uploads.pending, uploading: uploads.busy, expired: offer.expired })
  const chosen = staffChoice(choice)
  useLeaveWarning(uploads.pending.length > 0, LEAVE_TEXT)

  function record() {
    setConfirming(false)
    onRecord({ version: request.version, offerVersion: offer.version, choice, reason: choice === 'DECLINE' ? reason.trim() || null : null })
  }

  return (
    <Section title="Khách trả lời ngay tại showroom" icon={<FormOutlined />}>
      <div className={shared.stack}>
        <HoldNote offer={offer} />
        <div>
          <h3 className={styles.subtitle}>1. In phiếu cho khách đánh dấu và ký</h3>
          <PrintButton label="In phiếu trả lời" read={() => readSlip(request.id)} disabled={disabled} onConflict={onConflict} onFailure={onFailure}>
            {(slip, done) => <DecisionSlipPrint slip={slip} onDone={done} />}
          </PrintButton>
        </div>
        <div>
          <h3 className={styles.subtitle}>2. Chụp phiếu đã ký</h3>
          <p>Thấy rõ ô đã đánh dấu và chữ ký. Khách và Manager xem được ảnh này.</p>
          <SlipPhotos request={request} uploads={uploads} disabled={disabled} />
        </div>
        <div>
          <h3 className={styles.subtitle} id="decision-choice">3. Ghi đúng ô khách đã đánh dấu</h3>
          <Radio.Group className={styles.answers} optionType="button" buttonStyle="solid" size="large" aria-labelledby="decision-choice"
            options={STAFF_CHOICES.map(({ value, label }) => ({ value, label }))} value={choice} disabled={disabled} onChange={(event) => setChoice(event.target.value)} />
        </div>
        {choice === 'DECLINE' && <Field id="decision-reason" label="Lý do khách không bán (không bắt buộc)">
          <Input.TextArea id="decision-reason" rows={2} maxLength={MAX_TEXT_LENGTH} value={reason} disabled={disabled} onChange={(event) => setReason(event.target.value)} />
        </Field>}
        <div className={shared.actions}>
          <span role="status">{blocker}</span>
          <Button type="primary" icon={<CheckOutlined />} loading={saving} disabled={(disabled || Boolean(blocker)) && !saving} onClick={() => setConfirming(true)}>Ghi câu trả lời</Button>
        </div>
      </div>
      <Modal open={confirming} title={chosen && `Ghi khách "${chosen.label}"?`} okText="Đúng như phiếu, ghi lại" cancelText="Xem lại"
        okButtonProps={{ danger: choice === 'DECLINE' }} onCancel={() => setConfirming(false)} onOk={record}>
        {chosen && <>
          <p>Giá trên phiếu phải là <strong>{formatPrice(offer.priceVnd)}</strong>, hồ sơ <strong>{request.code}</strong>.</p>
          <p>{chosen.result} Khách nhận thông báo kèm ảnh phiếu. Ghi nhầm thì chỉ Manager hủy được.</p>
        </>}
      </Modal>
    </Section>
  )
}

import { useState } from 'react'
import { Alert, Button, Input, InputNumber, Modal, Radio } from 'antd'
import { SaveOutlined, SendOutlined, ToolOutlined } from '@ant-design/icons'
import { formatMileage, formatPrice } from '../../utils/format'
import InspectionItem from './InspectionItem'
import {
  findOfferErrors, hasUnsavedInspection, initialInspection, INSPECTION_RESULTS, inspectionCommand, inspectionFieldId,
  inspectionProgress, lowerThanDeclared, offerCommand,
} from './inspectionRules'
import { Field, PriceInput, Section } from './SellCarCommon'
import { staffSellRequestApi } from './sellRequestApi'
import DetailLayout from './DetailLayout'
import { isScored } from './scoreRules'
import ScoreSummary from './ScoreSummary'
import { formatRange, MAX_TEXT_LENGTH, quotePrice } from './sellRequestRules'
import { useInspectionPhotos } from './useInspectionPhotos'
import { focusField, useLeaveWarning } from './useLeaveWarning'
import styles from './Inspection.module.css'
import shared from './SellCar.module.css'

const INSPECTION_PHOTOS = { add: staffSellRequestApi.addInspectionPhoto, remove: staffSellRequestApi.removeInspectionPhoto }
const LEAVE_TEXT = 'Nội dung thẩm định chưa lưu sẽ mất. Vẫn rời trang?'

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F34 */
function PriceReference({ quote, suggestion, desiredPriceVnd }) {
  return (
    <p className={styles.reference}>
      Giá khách mong muốn: <strong>{desiredPriceVnd == null ? 'chưa nhập' : formatPrice(desiredPriceVnd)}</strong>.
      {' '}Giá lần 1 đã gửi khách: <strong>{quote ? quotePrice(quote) : 'không có'}</strong>.
      {suggestion && <> Giá gợi ý của hệ thống: <strong>{formatRange(suggestion.range)}</strong>.</>}
    </p>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F102 */
function MileageWarning({ mileage, declared }) {
  if (!lowerThanDeclared(mileage, declared)) return null
  return <Alert showIcon type="warning" title={`Thấp hơn số khách khai (${formatMileage(declared)}). Xem lại đồng hồ và hỏi khách.`} />
}

/**
 * Thẩm định lần 2 tại showroom, và sửa giá mua sau khi đã gửi (`revising`). Nội dung đang nhập được giữ khi lưu
 * lỗi, mất mạng hoặc hồ sơ được tải lại.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F33
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F34
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F35
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F112
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F124
 */
export default function InspectionEditor({ request, revising = false, busy, disabled, onSave, onOffer, onReturn, onCancel, onPhotoSaved, onConflict }) {
  const [input, setInput] = useState(() => initialInspection(request))
  const [errors, setErrors] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const uploads = useInspectionPhotos(request, { api: INSPECTION_PHOTOS, onSaved: onPhotoSaved, onConflict })
  const { version, vehicle, inspection, suggestion, quotes, desiredPriceVnd } = request
  const reference = <PriceReference quote={quotes.at(-1)} suggestion={suggestion} desiredPriceVnd={desiredPriceVnd} />
  const locked = disabled || uploads.busy
  const waitingPhotos = uploads.pending.length > 0
  const conclusion = revising ? 'PASS' : input.conclusion
  const unsaved = hasUnsavedInspection(input, request)
  const started = input.mileage !== null || input.items.some(isScored)
  let saveState = ''
  if (!revising && unsaved) saveState = 'Có nội dung chưa lưu'
  else if (!revising && started) saveState = 'Đã lưu nháp'
  useLeaveWarning(unsaved || waitingPhotos, LEAVE_TEXT)

  function change(values) {
    setInput((current) => ({ ...current, ...values }))
    setErrors(null)
  }
  const changeItem = (id, values) => change({ items: input.items.map((item) => (item.id === id ? { ...item, ...values } : item)) })

  function checkOffer() {
    const found = findOfferErrors(input)
    setErrors(found)
    if (found) requestAnimationFrame(() => focusField(found.first))
    else setConfirming(true)
  }

  return (
    <Section title={revising ? 'Sửa giá mua' : 'Thẩm định lần 2'} icon={<ToolOutlined />}
      description={revising ? 'Khách phải trả lời lại theo giá mới. Ảnh đã gửi được giữ nguyên.' : 'Khách chỉ thấy phần này sau khi bạn gửi giá mua.'}>
      <DetailLayout side={<div className={styles.sideBox}>
        <ScoreSummary items={input.items} />
        <Field id={inspectionFieldId('note')} label="Ghi chú kết luận cho khách (không bắt buộc)">
          <Input.TextArea id={inspectionFieldId('note')} rows={3} maxLength={MAX_TEXT_LENGTH} value={input.note} disabled={disabled}
            onChange={(event) => change({ note: event.target.value })} />
        </Field>
        {!revising && <div className={shared.field}>
          <strong id="inspection-conclusion">Kết luận cả xe</strong>
          <small>Đạt thì nhập giá mua. Không đạt thì trả xe kèm lý do.</small>
          <Radio.Group className={styles.choices} optionType="button" buttonStyle="solid" size="large" options={INSPECTION_RESULTS} aria-labelledby="inspection-conclusion"
            value={input.conclusion} disabled={disabled} onChange={(event) => change({ conclusion: event.target.value })} />
        </div>}
        {conclusion === 'PASS' && <div>
          {reference}
          <Field id={inspectionFieldId('priceVnd')} label="Giá mua" required error={errors?.priceVnd}>
            <PriceInput id={inspectionFieldId('priceVnd')} value={input.priceVnd} disabled={disabled} invalid={Boolean(errors?.priceVnd)}
              onChange={(priceVnd) => change({ priceVnd })} />
          </Field>
        </div>}
        {errors && <Alert showIcon type="error" title="Còn thông tin chưa đủ để gửi giá mua. Xem các ô được đánh dấu." />}
        {waitingPhotos && !uploads.busy && <Alert showIcon type="warning" title="Có ảnh chưa gửi được. Thử lại hoặc bỏ ảnh đó trước khi gửi giá mua." />}
        <div className={styles.sideActions}>
          <span className={styles.saveState} role="status">{saveState}</span>
          <div className={shared.endActions}>
            {revising ? <Button disabled={disabled} onClick={onCancel}>Đóng</Button> : <Button icon={<SaveOutlined />} loading={busy === 'inspection'}
              disabled={locked && busy !== 'inspection'} onClick={() => onSave(inspectionCommand(input, version))}>Lưu nháp</Button>}
            {conclusion === 'PASS' && <Button type="primary" icon={<SendOutlined />} loading={busy === 'offer'}
              disabled={(locked || waitingPhotos) && busy !== 'offer'} onClick={checkOffer}>{revising ? 'Gửi giá mới' : 'Gửi giá mua'}</Button>}
            {conclusion === 'FAIL' && <Button danger type="primary" disabled={locked} onClick={onReturn}>Trả xe</Button>}
          </div>
        </div>
      </div>}>
        <div className={`${shared.stack} ${styles.mileage}`}>
          <Field id={inspectionFieldId('mileage')} label="Số km trên đồng hồ" required error={errors?.mileage}>
            <InputNumber id={inspectionFieldId('mileage')} size="large" className={shared.fullWidth} min={0} precision={0} controls={false}
              suffix="km" inputMode="numeric" value={input.mileage} disabled={disabled} status={errors?.mileage ? 'error' : undefined}
              aria-invalid={Boolean(errors?.mileage)} onChange={(mileage) => change({ mileage })} />
          </Field>
          <MileageWarning mileage={input.mileage} declared={vehicle?.mileage} />
        </div>
        <div>
          <p className={styles.progress} role="status">{inspectionProgress(input.items)}</p>
          <ul className={styles.items}>
            {inspection.items.map((item) => (
              <InspectionItem key={item.id} item={item} value={input.items.find(({ id }) => id === item.id)} error={errors?.items?.[item.id]}
                photos={inspection.photos} requestId={request.id} read={staffSellRequestApi.readInspectionPhoto} uploads={revising ? null : uploads}
                disabled={disabled} onChange={(values) => changeItem(item.id, values)} />
            ))}
          </ul>
        </div>
      </DetailLayout>
      <Modal open={confirming} title="Gửi giá mua cho khách?" okText="Gửi cho khách" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onOffer(offerCommand(input, version)) }}>
        {confirming && <>
          <p>Khách sẽ thấy giá mua <strong>{formatPrice(input.priceVnd)}</strong>, điểm của {input.items.length} bộ phận, ảnh và ghi chú của bạn.</p>
          {reference}
          <MileageWarning mileage={input.mileage} declared={vehicle?.mileage} />
        </>}
      </Modal>
    </Section>
  )
}

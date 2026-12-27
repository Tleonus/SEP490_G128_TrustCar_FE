import { useEffect, useState } from 'react'
import { Alert, Button, Input, InputNumber, Modal, Radio } from 'antd'
import { SaveOutlined, SendOutlined, ToolOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import InspectionItem from './InspectionItem'
import {
  findOfferErrors, hasUnsavedInspection, initialInspection, INSPECTION_RESULTS, inspectionCommand, inspectionFieldId,
  inspectionProgress, MAX_MILEAGE, offerCommand,
} from './inspectionRules'
import { Field, PriceInput, Section } from './SellCarCommon'
import { staffSellRequestApi } from './sellRequestApi'
import { formatRange, MAX_TEXT_LENGTH } from './sellRequestRules'
import { useInspectionPhotos } from './useInspectionPhotos'
import styles from './Inspection.module.css'
import shared from './SellCar.module.css'

const LEAVE_TEXT = 'Nội dung thẩm định chưa lưu sẽ mất. Vẫn rời trang?'

/** Hỏi lại khi đóng tab, tải lại trang hoặc bấm một đường dẫn trong lúc còn nội dung chưa lưu. */
function useLeaveWarning(active) {
  useEffect(() => {
    if (!active) return undefined
    const onUnload = (event) => event.preventDefault()
    function onClick(event) {
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || event.ctrlKey || event.metaKey || link.protocol === 'tel:') return
      if (!window.confirm(LEAVE_TEXT)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [active])
}

function focusField(id) {
  const target = document.getElementById(id)
  target?.scrollIntoView({ block: 'center' })
  target?.focus({ preventScroll: true })
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F34 */
function PriceReference({ quote, suggestion }) {
  return (
    <p className={styles.reference}>
      Giá tham khảo đã gửi khách: <strong>{quote ? formatRange(quote.range) : 'không có'}</strong>.
      {suggestion && <> Giá gợi ý của hệ thống: <strong>{formatRange(suggestion.range)}</strong>.</>}
    </p>
  )
}

/**
 * Thẩm định lần 2 tại showroom, và sửa giá mua sau khi đã gửi (`revising`). Nội dung đang nhập được giữ khi lưu
 * lỗi, mất mạng hoặc hồ sơ được tải lại.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F33
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F34
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F35
 */
export default function InspectionEditor({ request, revising = false, busy, disabled, onSave, onOffer, onReturn, onCancel, onPhotoSaved, onConflict }) {
  const [input, setInput] = useState(() => initialInspection(request))
  const [errors, setErrors] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const uploads = useInspectionPhotos(request, { onSaved: onPhotoSaved, onConflict })
  const { version, inspection, suggestion, quotes } = request
  const locked = disabled || uploads.busy
  const waitingPhotos = uploads.pending.length > 0
  const conclusion = revising ? 'PASS' : input.conclusion
  const unsaved = hasUnsavedInspection(input, request)
  const started = input.mileage !== null || input.items.some(({ result }) => result)
  let saveState = ''
  if (!revising && unsaved) saveState = 'Có nội dung chưa lưu'
  else if (!revising && started) saveState = 'Đã lưu nháp'
  useLeaveWarning(unsaved || waitingPhotos)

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
      <div className={shared.stack}>
        <div className={styles.mileage}>
          <Field id={inspectionFieldId('mileage')} label="Số km trên đồng hồ" required error={errors?.mileage}>
            <InputNumber id={inspectionFieldId('mileage')} size="large" className={shared.fullWidth} min={0} max={MAX_MILEAGE} precision={0} controls={false}
              suffix="km" inputMode="numeric" value={input.mileage} disabled={disabled} status={errors?.mileage ? 'error' : undefined}
              aria-invalid={Boolean(errors?.mileage)} onChange={(mileage) => change({ mileage })} />
          </Field>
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
          <PriceReference quote={quotes.at(-1)} suggestion={suggestion} />
          <Field id={inspectionFieldId('priceVnd')} label="Giá mua" required error={errors?.priceVnd}>
            <PriceInput id={inspectionFieldId('priceVnd')} value={input.priceVnd} disabled={disabled} invalid={Boolean(errors?.priceVnd)}
              onChange={(priceVnd) => change({ priceVnd })} />
          </Field>
        </div>}
        {errors && <Alert showIcon type="error" title="Còn thông tin chưa đủ để gửi giá mua. Xem các ô được đánh dấu." />}
        {waitingPhotos && !uploads.busy && <Alert showIcon type="warning" title="Có ảnh chưa gửi được. Thử lại hoặc bỏ ảnh đó trước khi gửi giá mua." />}
      </div>
      <div className={shared.actions}>
        <span className={styles.saveState} role="status">{saveState}</span>
        <div className={shared.endActions}>
          {revising ? <Button disabled={disabled} onClick={onCancel}>Đóng</Button> : <Button icon={<SaveOutlined />} loading={busy === 'inspection'}
            disabled={locked && busy !== 'inspection'} onClick={() => onSave(inspectionCommand(input, version))}>Lưu nháp</Button>}
          {conclusion === 'PASS' && <Button type="primary" icon={<SendOutlined />} loading={busy === 'offer'}
            disabled={(locked || waitingPhotos) && busy !== 'offer'} onClick={checkOffer}>{revising ? 'Gửi giá mới' : 'Gửi giá mua'}</Button>}
          {conclusion === 'FAIL' && <Button danger type="primary" disabled={locked} onClick={onReturn}>Trả xe</Button>}
        </div>
      </div>
      <Modal open={confirming} title="Gửi giá mua cho khách?" okText="Gửi cho khách" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onOffer(offerCommand(input, version)) }}>
        {confirming && <>
          <p>Khách sẽ thấy giá mua <strong>{formatPrice(input.priceVnd)}</strong>, kết quả {input.items.length} mục, ảnh và ghi chú của bạn.</p>
          <PriceReference quote={quotes.at(-1)} suggestion={suggestion} />
        </>}
      </Modal>
    </Section>
  )
}

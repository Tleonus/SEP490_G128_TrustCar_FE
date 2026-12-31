import { useState } from 'react'
import { Alert, Button, Input, Modal, Progress } from 'antd'
import { EditOutlined, PlusOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import { formatMileage, formatPrice } from '../../utils/format'
import DetailLayout from './DetailLayout'
import PhotoReviewItem from './PhotoReviewItem'
import { countReviewed, newStaffItemId, reviewItemId } from './photoReviewRules'
import ScoreSummary, { ScoreList } from './ScoreSummary'
import { Field, PriceInput, Section, Timestamp } from './SellCarCommon'
import { NotSentPhotos } from './StaffPhotos'
import {
  findQuoteErrors, formatRange, initialReview, isReappraising, MAX_CHECKLIST_ITEMS, MAX_TEXT_LENGTH, quotePrice, reviewCommand,
} from './sellRequestRules'
import { focusField } from './useLeaveWarning'
import styles from './PhotoReview.module.css'
import shared from './SellCar.module.css'

const MAX_LABEL_LENGTH = 200

function AddItem({ full, disabled, onAdd }) {
  const [label, setLabel] = useState('')
  function add() {
    if (!label.trim() || full) return
    onAdd(label.trim())
    setLabel('')
  }
  return (
    <div className={shared.addItem}>
      <Input aria-label="Tên mục kiểm tra mới" placeholder={full ? `Tối đa ${MAX_CHECKLIST_ITEMS} mục` : 'Thêm mục kiểm tra khác'} maxLength={MAX_LABEL_LENGTH}
        value={label} disabled={disabled || full} onChange={(event) => setLabel(event.target.value)} onPressEnter={add} />
      <Button icon={<PlusOutlined />} disabled={disabled || full || !label.trim()} onClick={add}>Thêm</Button>
    </div>
  )
}

/** Mục ảnh trước, mục nhân viên tự thêm sau. Mục ảnh không bỏ được. */
function Checklist({ request, items, errors, disabled, onChange }) {
  const { id: requestId, vehicle, assessment } = request
  const photos = new Map((assessment.photoReview ?? []).map((photo) => [photo.id, photo]))
  const render = (item) => (
    <PhotoReviewItem key={item.id} item={item} photo={photos.get(item.id)} requestId={requestId} error={errors[item.id]} disabled={disabled}
      declared={item.id === 'photo_dashboard' && vehicle.mileage != null ? formatMileage(vehicle.mileage) : null}
      onChange={(values) => onChange(items.map((current) => (current.id === item.id ? { ...current, ...values } : current)))}
      onRemove={photos.has(item.id) ? undefined : () => onChange(items.filter(({ id }) => id !== item.id))} />
  )
  const others = items.filter(({ id }) => !photos.has(id))
  return (
    <>
      {photos.size > 0 && <ul className={styles.items}>{items.filter(({ id }) => photos.has(id)).map(render)}</ul>}
      <NotSentPhotos items={assessment.photosNotSent} />
      <div className={styles.others}>
        {photos.size > 0 && <h3>Mục khác</h3>}
        {others.length > 0 && <ul className={styles.items}>{others.map(render)}</ul>}
        <AddItem full={items.length >= MAX_CHECKLIST_ITEMS} disabled={disabled}
          onAdd={(label) => onChange([...items, { id: newStaffItemId(), label, score: null, result: null, note: '' }])} />
      </div>
    </>
  )
}

/**
 * Một giá của showroom; giá khách và giá hệ thống nằm cạnh để tham khảo.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F114
 */
function ShowroomPrice({ request, priceVnd, error, disabled, onChange }) {
  const { suggestion, desiredPriceVnd, reappraisal } = request
  const before = reappraisal?.requests.at(-1)?.previousPriceVnd
  return (
    <div>
      <Field id="review-price" label="Giá showroom mong muốn" required error={error}>
        <PriceInput id="review-price" value={priceVnd} disabled={disabled} invalid={Boolean(error)} onChange={onChange} />
      </Field>
      <dl className={styles.references}>
        <div><dt>Khách mong muốn</dt><dd>{desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(desiredPriceVnd)}</dd></div>
        {before != null && before !== desiredPriceVnd && <div><dt>Khách mong muốn trước đó</dt><dd>{formatPrice(before)}</dd></div>}
        <div><dt>Hệ thống gợi ý</dt><dd>{suggestion ? formatRange(suggestion.range) : 'Không có'}</dd></div>
      </dl>
    </div>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F118 */
function CustomerReason({ request }) {
  const latest = request.reappraisal?.requests.at(-1)
  const quote = request.quotes.at(-1)
  if (!latest || !isReappraising(request)) return null
  return (
    <Alert showIcon type="warning" title={`Khách yêu cầu thẩm định lại, lần ${latest.number}/${request.reappraisal.max}`}
      description={<div className={shared.stack}>
        <p className={shared.longText}>{latest.reason}</p>
        <details className={styles.previous}>
          <summary>Kết quả trước: {quotePrice(quote)}, gửi <Timestamp value={quote.quotedAt} /></summary>
          <ScoreList items={quote.checklist} />
        </details>
      </div>} />
  )
}

const firstErrorId = ({ items = {}, priceVnd }, checklist) => {
  const item = checklist.find(({ id }) => items[id])
  if (item) return reviewItemId(item.id)
  return priceVnd ? 'review-price' : null
}

/**
 * Điểm từng bộ phận, ghi chú và giá. Trên máy tính, điểm trung bình, giá và nút gửi luôn ở cạnh khi cuộn. Nội dung đang nhập được giữ khi hồ sơ được tải lại.
 * Khi chỉ gửi lại giá, các mục đã chấm được thu gọn.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F13
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F14
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F15
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F92
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F95
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F112
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F124
 */
export default function ReviewEditor({ request, can, busy, disabled, onSave, onQuote, onReject }) {
  const [review, setReview] = useState(() => initialReview(request))
  const [errors, setErrors] = useState({})
  const [confirming, setConfirming] = useState(false)
  const { status, version } = request
  const requote = status === 'QUOTED'
  const [open, setOpen] = useState(!requote)
  const total = review.checklist.length
  const reviewed = countReviewed(review.checklist)

  function change(values) {
    setReview((current) => ({ ...current, ...values }))
    setErrors({})
  }

  function checkQuote() {
    const found = findQuoteErrors(review)
    setErrors(found)
    if (!Object.keys(found).length) return setConfirming(true)
    if (found.checklist) setOpen(true)
    const target = firstErrorId(found, review.checklist)
    if (target) requestAnimationFrame(() => focusField(target))
  }

  return (
    <Section title={requote ? 'Cập nhật giá tham khảo' : 'Thẩm định lần 1'} icon={<EditOutlined />}
      description={requote ? 'Khách sẽ phải xem lại giá mới trước khi đồng ý.' : 'Đánh giá qua ảnh khách gửi. Khách chỉ thấy phần này sau khi bạn gửi kết quả.'}>
      <DetailLayout side={<div className={styles.sideBox}>
        <ScoreSummary items={review.checklist} />
        <Progress percent={total ? (reviewed / total) * 100 : 0} showInfo={false} size="small" aria-label="Số bộ phận đã chấm" />
        <ShowroomPrice request={request} priceVnd={review.priceVnd} error={errors.priceVnd} disabled={disabled} onChange={(priceVnd) => change({ priceVnd })} />
        <Field id="review-note" label="Ghi chú chung cho khách (không bắt buộc)">
          <Input.TextArea id="review-note" autoSize={{ minRows: 2, maxRows: 5 }} maxLength={MAX_TEXT_LENGTH} value={review.note} disabled={disabled}
            onChange={(event) => change({ note: event.target.value })} />
        </Field>
        {errors.checklist && <Alert showIcon type="error" title={errors.checklist} />}
        <div className={styles.sideActions}>
          <Button type="primary" icon={<SendOutlined />} loading={busy === 'quote'} disabled={disabled && busy !== 'quote'} onClick={checkQuote}>
            {requote ? 'Gửi giá mới' : 'Gửi kết quả cho khách'}
          </Button>
          {can.review && <Button icon={<SaveOutlined />} loading={busy === 'save'} disabled={disabled && busy !== 'save'}
            onClick={() => onSave(reviewCommand(review, version))}>Lưu nháp</Button>}
          {can.reject && <Button danger type="text" disabled={disabled} onClick={onReject}>Từ chối hồ sơ</Button>}
        </div>
      </div>}>
        <CustomerReason request={request} />
        {requote && <div><Button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Thu gọn kết quả từng bộ phận' : 'Xem hoặc sửa kết quả từng bộ phận'}</Button></div>}
        {!open && <ScoreList items={review.checklist} />}
        {open && <Checklist request={request} items={review.checklist} errors={errors.items ?? {}} disabled={disabled} onChange={(checklist) => change({ checklist })} />}
      </DetailLayout>
      <Modal open={confirming} title="Gửi kết quả cho khách?" okText="Gửi cho khách" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onQuote(reviewCommand(review, version)) }}>
        {confirming && <p>Khách sẽ thấy giá <strong>{formatPrice(review.priceVnd)}</strong>, điểm và ghi chú của {total} bộ phận, cùng ghi chú chung.</p>}
      </Modal>
    </Section>
  )
}

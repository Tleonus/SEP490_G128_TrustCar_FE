import { useState } from 'react'
import { Alert, Button, Input, Modal, Select } from 'antd'
import { DeleteOutlined, EditOutlined, PlusOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import { Field, PriceInput, Section } from './SellCarCommon'
import {
  CHECKLIST_RESULTS, findQuoteErrors, formatRange, initialReview, MAX_CHECKLIST_ITEMS, MAX_TEXT_LENGTH, reviewCommand,
} from './sellRequestRules'
import styles from './SellCar.module.css'

const MAX_LABEL_LENGTH = 200
const newItemId = () => `staff-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`

function ChecklistEditor({ items, invalidIds, disabled, onChange }) {
  const [label, setLabel] = useState('')
  const full = items.length >= MAX_CHECKLIST_ITEMS

  function add() {
    if (!label.trim() || full) return
    onChange([...items, { id: newItemId(), label: label.trim(), result: null }])
    setLabel('')
  }

  return (
    <div>
      <ul className={styles.checklist}>
        {items.map((item) => (
          <li key={item.id} data-invalid={invalidIds.includes(item.id)}>
            <span>{item.label}</span>
            <Select aria-label={`Kết quả: ${item.label}`} placeholder="Chọn kết quả" value={item.result} options={CHECKLIST_RESULTS}
              status={invalidIds.includes(item.id) ? 'error' : undefined} disabled={disabled}
              onChange={(result) => onChange(items.map((current) => (current.id === item.id ? { ...current, result } : current)))} />
            <Button type="text" icon={<DeleteOutlined />} aria-label={`Bỏ mục ${item.label}`} disabled={disabled}
              onClick={() => onChange(items.filter(({ id }) => id !== item.id))} />
          </li>
        ))}
      </ul>
      <div className={styles.addItem}>
        <Input aria-label="Tên mục kiểm tra mới" placeholder={full ? `Tối đa ${MAX_CHECKLIST_ITEMS} mục` : 'Thêm mục kiểm tra'} maxLength={MAX_LABEL_LENGTH}
          value={label} disabled={disabled || full} onChange={(event) => setLabel(event.target.value)} onPressEnter={add} />
        <Button icon={<PlusOutlined />} disabled={disabled || full || !label.trim()} onClick={add}>Thêm</Button>
      </div>
    </div>
  )
}

/**
 * Kết quả từng mục, ghi chú và khoảng giá. Nội dung đang nhập được giữ khi hồ sơ được tải lại.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F13
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F14
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F15
 */
export default function ReviewEditor({ request, can, busy, disabled, onSave, onQuote, onReject }) {
  const [review, setReview] = useState(() => initialReview(request))
  const [errors, setErrors] = useState({})
  const [confirming, setConfirming] = useState(false)
  const { suggestion, status, version } = request
  const requote = status === 'QUOTED'

  function change(values) {
    setReview((current) => ({ ...current, ...values }))
    setErrors({})
  }

  function checkQuote() {
    const found = findQuoteErrors(review)
    setErrors(found)
    if (!Object.keys(found).length) setConfirming(true)
  }

  return (
    <Section title={requote ? 'Cập nhật giá tham khảo' : 'Kết quả thẩm định'} icon={<EditOutlined />}
      description={requote ? 'Khách sẽ phải xem lại giá mới trước khi đồng ý.' : 'Khách chỉ thấy phần này sau khi bạn gửi kết quả.'}>
      <div className={styles.stack}>
        <ChecklistEditor items={review.checklist} invalidIds={errors.items ?? []} disabled={disabled} onChange={(checklist) => change({ checklist })} />
        {errors.checklist && <Alert showIcon type="error" title={errors.checklist} />}
        <p>{suggestion ? <>Giá gợi ý của hệ thống: <strong>{formatRange(suggestion.range)}</strong></> : 'Không có giá gợi ý cho hồ sơ này. Vui lòng tự nhập khoảng giá.'}</p>
        <div className={styles.fieldGrid}>
          <Field id="review-min" label="Giá thấp nhất" required error={errors.minVnd}>
            <PriceInput id="review-min" value={review.minVnd} disabled={disabled} invalid={Boolean(errors.minVnd)} onChange={(minVnd) => change({ minVnd })} />
          </Field>
          <Field id="review-max" label="Giá cao nhất" required error={errors.maxVnd}>
            <PriceInput id="review-max" value={review.maxVnd} disabled={disabled} invalid={Boolean(errors.maxVnd)} onChange={(maxVnd) => change({ maxVnd })} />
          </Field>
        </div>
        <Field id="review-note" label="Ghi chú cho khách (không bắt buộc)">
          <Input.TextArea id="review-note" rows={3} maxLength={MAX_TEXT_LENGTH} value={review.note} disabled={disabled}
            onChange={(event) => change({ note: event.target.value })} />
        </Field>
      </div>
      <div className={styles.actions}>
        {can.reject ? <Button danger disabled={disabled} onClick={onReject}>Từ chối hồ sơ</Button> : <span />}
        <div className={styles.endActions}>
          {can.review && <Button icon={<SaveOutlined />} loading={busy === 'save'} disabled={disabled && busy !== 'save'}
            onClick={() => onSave(reviewCommand(review, version))}>Lưu nháp</Button>}
          <Button type="primary" icon={<SendOutlined />} loading={busy === 'quote'} disabled={disabled && busy !== 'quote'} onClick={checkQuote}>
            {requote ? 'Gửi giá mới' : 'Gửi kết quả cho khách'}
          </Button>
        </div>
      </div>
      <Modal open={confirming} title="Gửi kết quả cho khách?" okText="Gửi cho khách" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onQuote(reviewCommand(review, version)) }}>
        {confirming && <p>Khách sẽ thấy khoảng giá <strong>{formatRange(review)}</strong>, kết quả {review.checklist.length} mục kiểm tra và ghi chú của bạn.</p>}
      </Modal>
    </Section>
  )
}

import { useState } from 'react'
import { Alert, Button, Input, Modal, Radio, Select } from 'antd'
import { ClockCircleOutlined } from '@ant-design/icons'
import { Field, Section, Timestamp } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import { MAX_TEXT_LENGTH } from './sellRequestRules'
import { useLoad } from './useLoad'
import { formatVisit, resultDays } from './visitTime'
import styles from './SellCar.module.css'

const PLACES = [{ value: true, label: 'Để lại showroom' }, { value: false, label: 'Khách mang về' }]
const loadHours = (options) => customerSellRequestApi.businessHours(options)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F136 */
export function DelayDialog({ busy, error, onCancel, onConfirm }) {
  const { loading, data: hours, error: loadError, reload } = useLoad(loadHours)
  const [openedAt] = useState(() => Date.now())
  const [reason, setReason] = useState('')
  const [resultDate, setResultDate] = useState(null)
  const [carStays, setCarStays] = useState(null)
  const complete = Boolean(reason.trim() && resultDate && carStays !== null)
  return (
    <Modal open title="Xe cần kiểm tra thêm?" okText="Hẹn ngày có kết quả" cancelText="Đóng" confirmLoading={busy} okButtonProps={{ disabled: !complete }}
      cancelButtonProps={{ disabled: busy }} onCancel={onCancel} onOk={() => onConfirm({ reason: reason.trim(), resultDate, carStays })}>
      <div className={styles.stack}>
        <p>Khách nhận thông báo và đọc được lý do này.</p>
        <Field id="delay-reason" label="Cần kiểm tra thêm gì?" required>
          <Input.TextArea id="delay-reason" rows={3} maxLength={MAX_TEXT_LENGTH} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <Field id="delay-date" label="Ngày có kết quả, trong 14 ngày tới" required>
          <Select id="delay-date" size="large" className={styles.fullWidth} placeholder="Chọn ngày" loading={loading} disabled={busy} value={resultDate} onChange={setResultDate}
            options={resultDays(hours ?? undefined, openedAt).map(({ date, label }) => ({ value: date, label }))} />
        </Field>
        <div className={styles.field}>
          <strong id="delay-car">Trong lúc chờ, xe ở đâu?</strong>
          <Radio.Group optionType="button" buttonStyle="solid" size="large" aria-labelledby="delay-car" options={PLACES} value={carStays} disabled={busy}
            onChange={(event) => setCarStays(event.target.value)} />
        </div>
        {carStays && <Alert showIcon type="info" title="Làm giấy giữ xe với khách bên ngoài hệ thống. Ở đây chỉ ghi xe đang để tại showroom." />}
        {loadError && <Alert showIcon type="error" title="Chưa tải được giờ mở cửa" action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

/**
 * Hạn trả kết quả lần 2 cho nhân viên. Hồ sơ mở trước bản này không có hạn.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F136
 */
export function InspectionDeadline({ request, disabled, onDelay }) {
  const { inspectionDueAt, inspectionDelay, overdue } = request
  return (
    <Section title={overdue ? 'Đã quá hạn trả kết quả lần 2' : 'Hạn trả kết quả lần 2'} icon={<ClockCircleOutlined />}
      description={inspectionDelay ? undefined : 'Buổi thẩm định khoảng 2 giờ, có kết quả và giá trong ngày.'}>
      <div className={styles.stack}>
        {inspectionDueAt && <p>Chậm nhất <strong>{formatVisit(inspectionDueAt)}</strong>.</p>}
        {inspectionDelay && <p className={styles.longText}>Đã hẹn lại lúc <Timestamp value={inspectionDelay.at} />, {inspectionDelay.carStays ? 'xe để tại showroom' : 'khách mang xe về'}. Lý do: {inspectionDelay.reason}</p>}
        <div><Button icon={<ClockCircleOutlined />} disabled={disabled} onClick={onDelay}>{inspectionDelay ? 'Đổi ngày có kết quả' : 'Cần kiểm tra thêm'}</Button></div>
      </div>
    </Section>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F130 */
export function CustomerDelay({ dueAt, delay }) {
  return (
    <Section title="Xe cần kiểm tra thêm" icon={<ClockCircleOutlined />}>
      <div className={styles.stack}>
        <p className={styles.longText}>{delay.reason}</p>
        {dueAt && <p>Showroom hẹn có kết quả chậm nhất <strong>{formatVisit(dueAt)}</strong>.</p>}
        <p>{delay.carStays ? 'Xe của bạn đang để tại showroom.' : 'Bạn đang giữ xe. Showroom sẽ liên hệ nếu cần bạn mang xe đến lại.'}</p>
      </div>
    </Section>
  )
}

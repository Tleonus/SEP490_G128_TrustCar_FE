import { useState } from 'react'
import { Alert, Button, Modal, Select, Skeleton } from 'antd'
import { Field } from './SellCarCommon'
import { customerSellRequestApi } from './sellRequestApi'
import { useLoad } from './useLoad'
import { toVisitAt, visitDays } from './visitTime'
import styles from './SellCar.module.css'

const loadHours = (options) => customerSellRequestApi.businessHours(options)

/**
 * Chọn ngày giờ mang xe đến. Chỉ đưa ra thời điểm showroom mở cửa.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F06
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F129
 */
export default function VisitPicker({ title, okText, busy, error, onCancel, onConfirm }) {
  const { loading, data: hours, error: loadError, reload } = useLoad(loadHours)
  const [openedAt] = useState(() => Date.now())
  const [date, setDate] = useState(null)
  const [time, setTime] = useState(null)
  const days = visitDays(hours, openedAt)
  const times = days.find((day) => day.date === date)?.times ?? []

  return (
    <Modal open title={title} okText={okText} cancelText="Đóng" confirmLoading={busy} onCancel={onCancel}
      okButtonProps={{ disabled: !date || !time }} cancelButtonProps={{ disabled: busy }}
      onOk={() => onConfirm(toVisitAt(date, time))}>
      {loading && <Skeleton active paragraph={{ rows: 2 }} />}
      {loadError && <Alert showIcon type="error" title="Chưa tải được giờ mở cửa"
        action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
      {hours && (days.length ? (
        <div className={styles.stack}>
          <Field id="visit-date" label="Ngày mang xe đến" required>
            <Select id="visit-date" size="large" placeholder="Chọn ngày" value={date} disabled={busy}
              options={days.map((day) => ({ value: day.date, label: day.label }))}
              onChange={(next) => { setDate(next); setTime(null) }} />
          </Field>
          <Field id="visit-time" label="Giờ đến" required>
            <Select id="visit-time" size="large" placeholder="Chọn giờ" value={time} disabled={busy || !date}
              options={times.map((value) => ({ value, label: value }))} onChange={setTime} />
          </Field>
          <p>Buổi hẹn mất khoảng <strong>2 giờ</strong>. Bạn có kết quả và giá mua ngay trong ngày, nên giờ đến cuối cùng cách giờ đóng cửa 2 giờ.</p>
          <p>Giờ Việt Nam. Bạn có thể đổi ngày trước giờ hẹn.</p>
        </div>
      ) : <Alert showIcon type="info" title="Showroom chưa mở lịch trong 30 ngày tới. Vui lòng liên hệ trực tiếp." />)}
      {error && <Alert showIcon type="error" title={error} />}
    </Modal>
  )
}

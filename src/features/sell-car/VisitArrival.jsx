import { useEffect, useState } from 'react'
import { Button, Modal } from 'antd'
import { CalendarOutlined, CheckOutlined } from '@ant-design/icons'
import { Section } from './SellCarCommon'
import { formatVisit, visitWindow } from './visitTime'
import styles from './SellCar.module.css'

const CLOCK_STEP_MS = 15000

const CONFIRM = {
  arrived: {
    title: 'Khách đã mang xe đến?', okText: 'Bắt đầu thẩm định',
    text: 'Checklist thẩm định lần 2 sẽ được tạo theo mẫu kiểm định hiện tại của showroom.',
  },
  missed: {
    title: 'Khách không đến?', okText: 'Ghi khách không đến', danger: true,
    text: 'Khách sẽ nhận email và có thể tự chọn lại ngày khác.',
  },
}

/**
 * Lịch hẹn và hai nút xác nhận. Nút tự mở khi tới giờ, không cần tải lại trang.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F32
 */
export default function VisitArrival({ visit, canRecord, busy, disabled, onRecord }) {
  const [now, setNow] = useState(() => Date.now())
  const [asking, setAsking] = useState(null)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_STEP_MS)
    return () => clearInterval(timer)
  }, [])
  const open = visitWindow(visit, now)
  const confirm = CONFIRM[asking]

  return (
    <Section title="Lịch mang xe đến" icon={<CalendarOutlined />}>
      <p><strong>{formatVisit(visit.scheduledAt)}</strong></p>
      {canRecord && <>
        {!open.arrive && <p>Xác nhận được khách đến từ đầu ngày hẹn.</p>}
        {open.arrive && !open.miss && <p>Chỉ ghi được khách không đến sau giờ hẹn.</p>}
        <div className={styles.actions}>
          <Button disabled={disabled || !open.miss} loading={busy === 'missed'} onClick={() => setAsking('missed')}>Khách không đến</Button>
          <Button type="primary" icon={<CheckOutlined />} disabled={disabled || !open.arrive} loading={busy === 'arrived'}
            onClick={() => setAsking('arrived')}>Khách đã đến</Button>
        </div>
      </>}
      {confirm && <Modal open title={confirm.title} okText={confirm.okText} cancelText="Đóng" okButtonProps={{ danger: confirm.danger }}
        onCancel={() => setAsking(null)} onOk={() => { setAsking(null); onRecord(asking) }}>
        <p>{confirm.text}</p>
      </Modal>}
    </Section>
  )
}

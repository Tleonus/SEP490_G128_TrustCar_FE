import { useMemo, useState } from 'react'
import { Button } from 'antd'
import { fetchAssigneeOptions } from '../test-drive-booking/api/staffingApi'
import RescheduleModal from '../test-drive-booking/components/RescheduleModal'
import { ReasonModal, ReassignModal } from '../sell-car/ActionDialogs'
import { staffPurchaseApi } from './purchaseApi'
import { MAX_NOTE, staffActions } from './purchaseRules'
import styles from './CarPurchase.module.css'

const CANCEL = {
  title: 'Khách không mua, hủy lịch?', okText: 'Hủy đơn và lịch', maxLength: MAX_NOTE,
  text: 'Đơn đã hủy không mở lại được. Lịch xem xe cũng bị hủy và khách được báo.',
}

/** Chỉ nhân viên đi làm và rảnh ở giờ hẹn mới nhận được đơn, theo đúng quy tắc của lịch hẹn. */
const reassignFor = (appointmentId) => ({
  title: 'Giao lại đơn mua', okText: 'Giao đơn',
  text: 'Lịch xem xe cũng chuyển sang người này. Danh sách gồm nhân viên đi làm ngày hẹn.',
  load: ({ signal }) => fetchAssigneeOptions(appointmentId, signal),
  optionsOf: (data) => (data?.options ?? []).filter(({ current }) => !current)
    .map(({ _id, fullName, busy }) => ({ value: _id, label: busy ? `${fullName} (bận khung giờ này)` : fullName, disabled: busy })),
})

/** Hộp đổi giờ có sẵn nhận một lượt hẹn; đơn mua chỉ giữ một lịch của một xe. */
const visitOf = ({ code, visit, car }) => ({
  visitId: visit.appointmentId, visitCode: `của đơn ${code}`, scheduledAt: visit.scheduledAt,
  appointments: [{ _id: visit.appointmentId, status: 'CONFIRMED', car: { make: car.title, vehicleCode: car.vehicleCode } }],
})

/**
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F15
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F16
 */
export default function StaffPurchaseActions({ request, user, record }) {
  const { busy, act, reload, show } = record
  const [dialog, setDialog] = useState('')
  const can = staffActions(request, user)
  const { id, version } = request
  const { appointmentId } = request.visit
  const reassignTo = useMemo(() => reassignFor(appointmentId), [appointmentId])
  const close = () => setDialog('')

  async function send(call, done) {
    await act(call, done)
    close()
  }
  function moved() {
    close()
    show('success', 'Đã đổi giờ hẹn xem xe.')
    reload()
  }
  function stale({ message }) {
    close()
    show('warning', message)
    reload()
  }

  if (!can.confirm && !can.cancel && !can.moveVisit && !can.reassign) return null
  return (
    <>
      <div className={styles.actionRow}>
        {can.confirm && <Button type="primary" size="large" loading={busy}
          onClick={() => act(() => staffPurchaseApi.confirm(id, { version }), 'Đã xác nhận lịch và gửi chính sách cọc cho khách.')}>
          Khách vẫn mua, gửi chính sách cọc
        </Button>}
        {can.moveVisit && <Button size="large" disabled={busy} onClick={() => setDialog('move')}>Đổi giờ hẹn</Button>}
        {can.reassign && <Button size="large" disabled={busy} onClick={() => setDialog('reassign')}>Giao lại</Button>}
        {can.cancel && <Button danger size="large" disabled={busy} onClick={() => setDialog('cancel')}>Khách không mua, hủy lịch</Button>}
      </div>
      {dialog === 'cancel' && <ReasonModal dialog={CANCEL} busy={busy} onCancel={close}
        onConfirm={(reason) => send(() => staffPurchaseApi.cancel(id, { version, reason }), 'Đã hủy đơn và lịch xem xe.')} />}
      {dialog === 'reassign' && <ReassignModal dialog={reassignTo} request={request} busy={busy} onCancel={close}
        onConfirm={(assigneeId) => send(() => staffPurchaseApi.reassign(id, { version, assigneeId }), 'Đã giao lại đơn mua.')} />}
      {dialog === 'move' && <RescheduleModal visit={visitOf(request)} audience="staff" onClose={close} onDone={moved} onStale={stale} />}
    </>
  )
}

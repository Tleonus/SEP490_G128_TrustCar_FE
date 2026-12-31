import { useCallback, useState } from 'react'
import { Alert, Button, Input, Modal, Select } from 'antd'
import { fetchAssigneeOptions } from '../test-drive-booking/api/staffingApi'
import RescheduleModal from '../test-drive-booking/components/RescheduleModal'
import { useLoad } from '../sell-car/useLoad'
import { Field } from '../sell-car/SellCarCommon'
import { staffPurchaseApi } from './purchaseApi'
import { MAX_NOTE, staffActions } from './purchaseRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F15 */
function CancelDialog({ busy, onClose, onConfirm }) {
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  return (
    <Modal open title="Khách không mua, hủy lịch?" okText="Hủy đơn và lịch" cancelText="Đóng" okButtonProps={{ danger: true }}
      cancelButtonProps={{ disabled: busy }} confirmLoading={busy} onCancel={busy ? undefined : onClose}
      onOk={() => (reason.trim() ? onConfirm(reason.trim()) : setMissing(true))}>
      <div className={sell.stack}>
        <p>Đơn đã hủy không mở lại được. Lịch xem xe cũng bị hủy và khách được báo.</p>
        <Field id="staff-cancel-reason" label="Lý do" required error={missing ? 'Nhập lý do.' : ''}>
          <Input.TextArea id="staff-cancel-reason" rows={3} maxLength={MAX_NOTE} value={reason} disabled={busy} status={missing ? 'error' : undefined}
            aria-invalid={missing} onChange={(event) => { setReason(event.target.value); setMissing(false) }} />
        </Field>
      </div>
    </Modal>
  )
}

/** Chỉ nhân viên đi làm và rảnh ở giờ hẹn mới nhận được đơn, theo đúng quy tắc của lịch hẹn. */
function ReassignDialog({ request, busy, onClose, onConfirm }) {
  const { appointmentId } = request.visit
  const { loading, data, error, reload } = useLoad(useCallback(({ signal }) => fetchAssigneeOptions(appointmentId, signal), [appointmentId]))
  const [assigneeId, setAssigneeId] = useState(null)
  const options = (data?.options ?? []).filter(({ current }) => !current)
    .map(({ _id, fullName, busy: taken }) => ({ value: _id, label: taken ? `${fullName} (bận khung giờ này)` : fullName, disabled: taken }))
  return (
    <Modal open title="Giao lại đơn mua" okText="Giao đơn" cancelText="Đóng" okButtonProps={{ disabled: !assigneeId }}
      cancelButtonProps={{ disabled: busy }} confirmLoading={busy} onCancel={busy ? undefined : onClose} onOk={() => onConfirm(assigneeId)}>
      <div className={sell.stack}>
        <p>Lịch xem xe cũng chuyển sang người này. Danh sách gồm nhân viên đi làm ngày hẹn.</p>
        <Field id="purchase-assignee" label="Người phụ trách mới" required>
          <Select id="purchase-assignee" size="large" className={sell.fullWidth} showSearch={{ optionFilterProp: 'label' }} loading={loading} disabled={busy}
            placeholder="Chọn nhân viên" options={options} value={assigneeId} onChange={setAssigneeId} notFoundContent={loading ? 'Đang tải…' : 'Không có nhân viên phù hợp'} />
        </Field>
        {error && <Alert showIcon type="error" title="Chưa tải được danh sách nhân viên" action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
      </div>
    </Modal>
  )
}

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
      {dialog === 'cancel' && <CancelDialog busy={busy} onClose={close}
        onConfirm={(reason) => send(() => staffPurchaseApi.cancel(id, { version, reason }), 'Đã hủy đơn và lịch xem xe.')} />}
      {dialog === 'reassign' && <ReassignDialog request={request} busy={busy} onClose={close}
        onConfirm={(assigneeId) => send(() => staffPurchaseApi.reassign(id, { version, assigneeId }), 'Đã giao lại đơn mua.')} />}
      {dialog === 'move' && <RescheduleModal visit={visitOf(request)} audience="staff" onClose={close} onDone={moved} onStale={stale} />}
    </>
  )
}

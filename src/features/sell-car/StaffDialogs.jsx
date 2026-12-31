import { useState } from 'react'
import { Alert, Button, Input, Modal, Select } from 'antd'
import { fetchStaffUsers } from '../user-management/api/userManagementApi'
import { CONTRACT_ROLES } from './contractRules'
import { carWasReceived, HANDOVER_ROLES } from './handoverRules'
import { Field } from './SellCarCommon'
import { contractApi, decisionApi, handoverApi, staffSellRequestApi } from './sellRequestApi'
import { HANDLER_ROLES, MAX_TEXT_LENGTH } from './sellRequestRules'
import { useLoad } from './useLoad'
import styles from './SellCar.module.css'

/** Các thao tác bắt buộc có lý do. `call` là API, `done` là câu báo khi xong. */
const REASON_DIALOGS = {
  reject: {
    title: 'Từ chối hồ sơ?', okText: 'Từ chối hồ sơ', text: 'Khách sẽ thấy lý do này. Hồ sơ đã từ chối không mở lại được.',
    call: staffSellRequestApi.reject, done: 'Đã từ chối hồ sơ.',
  },
  returnCar: {
    title: 'Trả xe và kết thúc hồ sơ?', okText: 'Trả xe', text: 'Khách sẽ thấy lý do này. Hồ sơ đã kết thúc không mở lại được.',
    call: staffSellRequestApi.returnCar, done: 'Đã trả xe và kết thúc hồ sơ.',
  },
  rejectPurchase: {
    title: 'Từ chối kết quả thẩm định?', okText: 'Từ chối kết quả',
    text: 'Chỉ nhân viên thấy lý do này. Hồ sơ về lại người phụ trách để sửa giá, gửi lại hoặc trả xe.',
    call: staffSellRequestApi.rejectPurchase, done: 'Đã trả kết quả về người phụ trách.',
  },
  cancelDecision: {
    title: 'Hủy câu trả lời đã ghi?', okText: 'Hủy câu trả lời',
    text: 'Dùng khi nhân viên ghi sai. Hồ sơ quay về chờ khách trả lời giá mua và khách được báo. Ảnh phiếu cũ vẫn giữ trong lịch sử, lý do chỉ nhân viên thấy.',
    call: decisionApi.cancel, done: 'Đã hủy câu trả lời. Hồ sơ đang chờ khách trả lời lại.',
  },
  rejectContract: {
    title: 'Trả lại hợp đồng để sửa?', okText: 'Trả lại hợp đồng',
    text: 'Người phụ trách sẽ thấy lý do này và sửa lại điều khoản. Khách không thấy.',
    call: contractApi.reject, done: 'Đã trả hợp đồng về người phụ trách.',
  },
  reopenContract: {
    title: 'Mở lại hợp đồng để sửa?', okText: 'Mở lại để sửa',
    text: 'Bản đã duyệt không còn hiệu lực và ảnh bản ký đã tải sẽ bị xóa. Hợp đồng cần Manager duyệt lại, bản đã in không dùng được nữa.',
    call: contractApi.reopen, done: 'Đã mở lại hợp đồng để sửa.',
  },
  stopContract: {
    title: 'Dừng ký gửi và kết thúc hồ sơ?', okText: 'Dừng ký gửi', text: 'Khách sẽ thấy lý do này và nhận email. Hồ sơ đã kết thúc không mở lại được.',
    call: contractApi.stop, done: 'Đã dừng ký gửi và kết thúc hồ sơ.',
    warn: (request) => carWasReceived(request) && 'Xe có thể đang ở showroom theo biên bản nhận xe. Nhớ trả xe, chìa khóa và giấy tờ cho khách.',
  },
  voidPayment: {
    title: 'Hủy ghi nhận khoản tiền này?', okText: 'Hủy ghi nhận',
    text: 'Dùng khi ghi sai. Khoản này vẫn nằm trong lịch sử, hồ sơ quay về bước chờ ghi nhận tiền. Hệ thống không hoàn tiền cho khách.',
    call: contractApi.voidPayment, done: 'Đã hủy ghi nhận tiền.',
    warn: (request) => carWasReceived(request) && 'Xe có thể đang ở showroom theo biên bản nhận xe. Hủy ghi nhận tiền không phải là trả xe.',
  },
  rejectHandover: {
    title: 'Trả lại biên bản nhận xe?', okText: 'Trả lại biên bản',
    text: 'Người nhận xe sẽ thấy lý do này, sửa lại, in và ký lại với khách. Khách không thấy lý do.',
    call: handoverApi.reject, done: 'Đã trả biên bản về người nhận xe.',
  },
}

/**
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F16
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F69
 */
export function ReasonDialog({ name, request, busy, error, onCancel, onConfirm }) {
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  const dialog = REASON_DIALOGS[name]
  if (!dialog) return null
  const warning = dialog.warn?.(request)
  return (
    <Modal open title={dialog.title} okText={dialog.okText} cancelText="Đóng" confirmLoading={busy}
      okButtonProps={{ danger: true }} cancelButtonProps={{ disabled: busy }} onCancel={onCancel}
      onOk={() => (reason.trim() ? onConfirm(reason.trim(), dialog) : setMissing(true))}>
      <div className={styles.stack}>
        <p>{dialog.text}</p>
        {warning && <Alert showIcon type="warning" title={warning} />}
        <Field id="close-reason" label="Lý do" required error={missing ? 'Nhập lý do.' : ''}>
          <Input.TextArea id="close-reason" rows={3} maxLength={MAX_TEXT_LENGTH} value={reason} disabled={busy}
            aria-invalid={missing} status={missing ? 'error' : undefined}
            onChange={(event) => { setReason(event.target.value); setMissing(false) }} />
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

const loadStaff = (roles) => ({ signal }) => fetchStaffUsers({ roles: roles.join(','), isActive: true, limit: 100 }, signal)
const REASSIGN_DIALOGS = {
  reassign: {
    title: 'Giao lại hồ sơ', okText: 'Giao hồ sơ', load: loadStaff(HANDLER_ROLES), current: ({ assignee }) => assignee,
    call: staffSellRequestApi.reassign, done: 'Đã giao lại hồ sơ.',
  },
  reassignContract: {
    title: 'Giao lại hợp đồng', okText: 'Giao hợp đồng', load: loadStaff(CONTRACT_ROLES), current: ({ contractHandler }) => contractHandler,
    call: contractApi.reassign, done: 'Đã giao lại hợp đồng.',
  },
  reassignHandover: {
    title: 'Giao việc nhận xe', okText: 'Giao việc', load: loadStaff(HANDOVER_ROLES), current: ({ handoverHandler }) => handoverHandler,
    call: handoverApi.reassign, done: 'Đã giao việc nhận xe.',
  },
}

function ReassignModal({ dialog, request, busy, error, onCancel, onConfirm }) {
  const { loading, data, error: loadError, reload } = useLoad(dialog.load)
  const [assigneeId, setAssigneeId] = useState(null)
  const current = dialog.current(request)
  const options = (data?.items ?? []).filter(({ _id }) => _id !== current?.id).map(({ _id, fullName }) => ({ value: _id, label: fullName }))
  return (
    <Modal open title={dialog.title} okText={dialog.okText} cancelText="Đóng" confirmLoading={busy} onCancel={onCancel}
      okButtonProps={{ disabled: !assigneeId }} cancelButtonProps={{ disabled: busy }} onOk={() => onConfirm(assigneeId, dialog)}>
      <div className={styles.stack}>
        <Field id="reassign-to" label="Người phụ trách mới" required>
          <Select id="reassign-to" size="large" className={styles.fullWidth} showSearch={{ optionFilterProp: 'label' }} loading={loading} disabled={busy}
            placeholder="Chọn nhân viên" options={options} value={assigneeId} onChange={setAssigneeId} />
        </Field>
        {loadError && <Alert showIcon type="error" title="Chưa tải được danh sách nhân viên" action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

export function ReassignDialog({ name, ...props }) {
  const dialog = REASSIGN_DIALOGS[name]
  return dialog ? <ReassignModal dialog={dialog} {...props} /> : null
}

import { useState } from 'react'
import { Alert, Button, Input, Modal, Select } from 'antd'
import { Field } from './SellCarCommon'
import { MAX_TEXT_LENGTH } from './sellRequestRules'
import { useLoad } from './useLoad'
import styles from './SellCar.module.css'

/** Hộp hỏi lý do dùng chung. `dialog.optional` cho phép bỏ trống lý do. */
export function ReasonModal({ dialog, request, busy, error, onCancel, onConfirm }) {
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  const warning = dialog.warn?.(request)
  return (
    <Modal open title={dialog.title} okText={dialog.okText} cancelText={dialog.cancelText ?? 'Đóng'} confirmLoading={busy}
      okButtonProps={{ danger: true }} cancelButtonProps={{ disabled: busy }} onCancel={onCancel}
      onOk={() => (dialog.optional || reason.trim() ? onConfirm(reason.trim(), dialog) : setMissing(true))}>
      <div className={styles.stack}>
        <p>{dialog.text}</p>
        {warning && <Alert showIcon type="warning" title={warning} />}
        <Field id="close-reason" label={dialog.optional ? 'Lý do (không bắt buộc)' : 'Lý do'} required={!dialog.optional} error={missing ? 'Nhập lý do.' : ''}>
          <Input.TextArea id="close-reason" rows={3} maxLength={dialog.maxLength ?? MAX_TEXT_LENGTH} value={reason} disabled={busy}
            aria-invalid={missing} status={missing ? 'error' : undefined}
            onChange={(event) => { setReason(event.target.value); setMissing(false) }} />
        </Field>
        {error && <Alert showIcon type="error" title={error} />}
      </div>
    </Modal>
  )
}

const otherStaff = (data, current) => (data?.items ?? []).filter(({ _id }) => _id !== current?.id)
  .map(({ _id, fullName }) => ({ value: _id, label: fullName }))

/** `dialog.optionsOf` đổi dữ liệu tải về thành danh sách chọn; bỏ trống thì là mọi nhân viên trừ người đang giữ. */
export function ReassignModal({ dialog, request, busy, error, onCancel, onConfirm }) {
  const { loading, data, error: loadError, reload } = useLoad(dialog.load)
  const [assigneeId, setAssigneeId] = useState(null)
  const options = (dialog.optionsOf ?? otherStaff)(data, dialog.current?.(request))
  return (
    <Modal open title={dialog.title} okText={dialog.okText} cancelText="Đóng" confirmLoading={busy} onCancel={onCancel}
      okButtonProps={{ disabled: !assigneeId }} cancelButtonProps={{ disabled: busy }} onOk={() => onConfirm(assigneeId, dialog)}>
      <div className={styles.stack}>
        {dialog.text && <p>{dialog.text}</p>}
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

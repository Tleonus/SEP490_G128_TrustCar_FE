import { useState } from 'react'
import { Modal, Input, Alert } from 'antd'
import { roleBadgeClass, roleLabel } from '../constants/userManagementConstants'
import { requiresManagerRemovalReason, validateManagerRemoval } from '../utils/roleSelection'
import RoleCheckboxGroup from './RoleCheckboxGroup'
import styles from '../styles/UserManagementPage.module.css'

/**
 * Modal gán nhiều vai trò cho một nhân sự (KAN-93).
 *
 * Lưu ý nghiệp vụ hiển thị cho người dùng: BE tăng tokenVersion khi đổi role, nên
 * phiên đang mở của nhân sự đó bị thu hồi ngay — họ phải đăng nhập lại.
 *
 * Tách quyền MANAGER: bỏ MANAGER bắt buộc nhập lý do (BE lưu vào Nhật ký hoạt động và
 * từ chối nếu đó là admin cuối cùng), nên modal hiện ô lý do ngay khi bỏ tick.
 */
const { TextArea } = Input

export default function RoleAssignModal({ user, roles, open, saving, onCancel, onSave }) {
  const current = user?.roleNames?.length ? user.roleNames : (user?.roleName ? [user.roleName] : [])
  const [selected, setSelected] = useState(() => [...current])
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)

  const willRemove = current.filter((n) => !selected.includes(n))
  const needsReason = requiresManagerRemovalReason(current, selected)
  const reasonError = touched ? validateManagerRemoval(current, selected, reason) : null

  const handleOk = () => {
    setTouched(true)
    if (validateManagerRemoval(current, selected, reason)) return
    onSave(selected, needsReason ? reason.trim() : undefined)
  }

  return (
    <Modal
      title={user ? `Vai trò của ${user.fullName || user.email}` : 'Vai trò'}
      open={open}
      onCancel={onCancel}
      confirmLoading={saving}
      okText="Lưu vai trò"
      cancelText="Hủy"
      okButtonProps={{ disabled: Boolean(validateManagerRemoval(current, selected, reason)) }}
      onOk={handleOk}
      destroyOnHidden
    >
      <p className={styles.modalHint}>
        Chọn một hoặc nhiều vai trò. Vai trò đầu tiên là vai trò chính dùng để hiển thị.
      </p>

      <div className={styles.currentBadges}>
        {current.map((name) => (
          <span key={name} className={`${styles.badge} ${styles[roleBadgeClass(name)]}`}>
            {roleLabel(name)}
          </span>
        ))}
      </div>

      <RoleCheckboxGroup
        roles={roles}
        value={selected}
        primaryName={user?.roleName}
        onChange={setSelected}
        disabled={saving}
      />

      {willRemove.length > 0 && (
        <p className={styles.warning}>
          Bỏ vai trò {willRemove.map(roleLabel).join(', ')} sẽ thu hồi quyền tương ứng ngay
          và đăng xuất mọi phiên đang mở của người này.
        </p>
      )}

      {needsReason && (
        <>
          <Alert
            type="warning"
            showIcon
            title="Thu hồi vai trò Quản lý"
            description="Hệ thống phải còn ít nhất một Quản lý đang hoạt động. Lý do sẽ được lưu vào Nhật ký hoạt động."
            style={{ marginBottom: 12 }}
          />
          <label style={{ display: 'block', fontWeight: 500, marginBottom: 6 }}>
            Lý do thu hồi <span style={{ color: '#d4380d' }}>*</span>
          </label>
          <TextArea
            rows={3}
            maxLength={200}
            showCount
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="VD: chuyển sang phụ trách kinh doanh"
            status={reasonError ? 'error' : undefined}
            disabled={saving}
          />
          {reasonError && (
            <div style={{ color: '#d4380d', marginTop: 6, fontSize: 13 }}>{reasonError}</div>
          )}
        </>
      )}
    </Modal>
  )
}

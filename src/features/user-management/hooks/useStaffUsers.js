import { useCallback, useEffect, useState } from 'react'
import { message } from 'antd'
import {
  fetchAssignableRoles,
  fetchStaffUsers,
  updateUserRoles,
  resetStaffPassword,
  lockStaffUser,
  unlockStaffUser,
} from '../api/userManagementApi'
import { buildRoleIdsPayload, validateManagerRemoval, validateRoleSelection } from '../utils/roleSelection'
import { staffActionError } from '../utils/staffActionError'

/**
 * Trạng thái màn quản lý nhân sự (KAN-93). Tách khỏi component để trang chỉ lo
 * trình bày. BE vẫn là nơi kiểm quyền cuối cùng.
 */
export function useStaffUsers() {
  const [response, setResponse] = useState({ items: [], meta: null, roles: [], error: null })
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [savingId, setSavingId] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const request = { page, reloadKey }
    Promise.all([
      fetchStaffUsers({ page, limit: 20 }, controller.signal),
      fetchAssignableRoles(controller.signal),
    ])
      .then(([list, roles]) => {
        if (!controller.signal.aborted) setResponse({ ...request, ...list, roles, error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        const text = error?.response?.data?.message || 'Không tải được danh sách nhân sự.'
        setResponse((previous) => ({ ...previous, ...request, error: text }))
      })
    return () => controller.abort()
  }, [page, reloadKey])

  const { items, meta, roles } = response
  const current = response.page === page && response.reloadKey === reloadKey
  const error = current ? response.error : null
  const status = current ? (error ? 'error' : 'ready') : 'loading'
  const load = useCallback(() => setReloadKey((key) => key + 1), [])

  /**
   * Lưu tập role mới cho một nhân sự. Trả về true khi BE chấp nhận.
   * Cập nhật lại dòng trong danh sách bằng dữ liệu BE trả về — không tự suy đoán
   * để tránh lệch với role chính do BE chọn.
   *
   * `reason` được chuyển tiếp cho BE khi thao tác thu hồi MANAGER; BE vẫn là nơi
   * quyết định cuối cùng (REASON_REQUIRED / LAST_ADMIN).
   */
  const saveRoles = useCallback(async (user, selectedNames, reason) => {
    const invalid = validateRoleSelection(selectedNames)
    if (invalid) { message.error(invalid); return false }

    const currentNames = user.roleNames?.length ? user.roleNames : (user.roleName ? [user.roleName] : [])
    const reasonInvalid = validateManagerRemoval(currentNames, selectedNames, reason)
    if (reasonInvalid) { message.error(reasonInvalid); return false }

    const roleIds = buildRoleIdsPayload(selectedNames, user.roleName, roles)
    if (roleIds.length === 0) { message.error('Vai trò đã chọn không hợp lệ.'); return false }

    setSavingId(user._id)
    try {
      const updated = await updateUserRoles(user._id, roleIds, { reason })
      setResponse((previous) => ({
        ...previous,
        items: previous.items.map((entry) => (
          entry._id === user._id
            ? { ...entry, roleNames: updated.roleNames, roleName: updated.roleName, roles: updated.roles }
            : entry
        )),
      }))
      message.success('Đã cập nhật vai trò. Người dùng sẽ phải đăng nhập lại.')
      return true
    } catch (err) {
      message.error(staffActionError(err, 'Cập nhật vai trò thất bại.'))
      return false
    } finally {
      setSavingId(null)
    }
  }, [roles])

  /**
   * KAN-101 — chạy một trong 3 action "nguy hiểm": reset / lock / unlock.
   * Trả về true khi BE chấp nhận; UI dùng giá trị trả về để đóng modal.
   * Sau khi thành công reload trang hiện tại để lấy lại trạng thái locked.
   */
  const runAction = useCallback(async (user, type, reason) => {
    setSavingId(user._id)
    try {
      if (type === 'reset') {
        await resetStaffPassword(user._id, { reason })
        message.success('Đã gửi email mật khẩu mới cho nhân sự.')
      } else if (type === 'lock') {
        await lockStaffUser(user._id, { reason })
        message.success('Đã khoá tài khoản. Nhân sự không thể đăng nhập cho tới khi được mở khoá.')
      } else if (type === 'unlock') {
        await unlockStaffUser(user._id, { reason })
        message.success('Đã mở khoá tài khoản.')
      } else {
        return false
      }
      load()
      return true
    } catch (err) {
      message.error(staffActionError(err, 'Thao tác thất bại.'))
      return false
    } finally {
      setSavingId(null)
    }
  }, [load])

  return { items, meta, roles, status, error, page, setPage, load, saveRoles, savingId, runAction }
}

export default { useStaffUsers }

import { ADMIN_AREA_ROLES, ROLES } from '../constants/roles'

/**
 * KAN-93: một tài khoản có thể giữ nhiều vai trò. Mọi guard/route đọc role phải
 * xét toàn bộ `roleNames` thay vì mỗi `roleName` (role chính) để nhân sự kiêm
 * nhiệm (vd SALES_STAFF + INSPECTOR_STAFF) không bị chặn nhầm.
 */

const PROFILE_PATH = '/profile'

/** Trả về mảng tên role của user, chấp nhận cả payload cũ chỉ có roleName. */
export function rolesOf(user) {
  if (!user) return []
  if (Array.isArray(user.roleNames) && user.roleNames.length) return user.roleNames
  return user.roleName ? [user.roleName] : []
}

/** User có ít nhất một trong các role được liệt kê. */
export function hasAnyRole(user, roles) {
  const owned = rolesOf(user)
  return roles.some((role) => owned.includes(role))
}

export const canEnterAdminArea = (user) => hasAnyRole(user, ADMIN_AREA_ROLES)

/**
 * Nơi đưa người đã đăng nhập tới khi họ không được vào /admin. Trang đích luôn nằm ngoài
 * khu quản trị nên không tạo vòng chuyển hướng.
 *
 * @ears .sdd/features/role-restructure/SPEC.md#REQ-F04
 */
export const outsideAdminPath = (user) => (hasAnyRole(user, [ROLES.DELIVERY_STAFF]) ? PROFILE_PATH : '/')

/**
 * Trang nội bộ mở sau khi nhân sự đăng nhập; null với khách hàng (trang đăng nhập tự xử lý).
 *
 * @ears .sdd/features/role-restructure/SPEC.md#REQ-F03
 * @param {object} user
 * @param {{ pathname?: string, search?: string, hash?: string }} [from] Trang đang mở trước khi bị yêu cầu đăng nhập.
 * @param {string} adminHome Trang mặc định của khu quản trị.
 */
export function staffDestination(user, from, adminHome) {
  if (canEnterAdminArea(user)) {
    return from?.pathname?.startsWith('/admin/')
      ? `${from.pathname}${from.search || ''}${from.hash || ''}`
      : adminHome
  }
  return hasAnyRole(user, [ROLES.DELIVERY_STAFF]) ? PROFILE_PATH : null
}

/**
 * Phiên lưu trong trình duyệt chỉ có vai trò mà bản này không biết (vd ADMIN trước khi đổi tên):
 * giữ lại sẽ khiến nhân sự mất menu mà không rõ lý do, nên phải đăng nhập lại.
 *
 * @ears .sdd/features/role-restructure/SPEC.md#REQ-F09
 */
export function hasOnlyUnknownRoles(user) {
  const owned = rolesOf(user)
  return owned.length > 0 && !owned.some((role) => Object.hasOwn(ROLES, role))
}

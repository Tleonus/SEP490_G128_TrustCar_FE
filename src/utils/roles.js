import { ADMIN_AREA_ROLES, ROLES, SELL_REQUEST_ROLES } from '../constants/roles'
import { ADMIN_PATHS } from '../router/paths'

/**
 * KAN-93: một tài khoản có thể giữ nhiều vai trò. Mọi guard/route đọc role phải
 * xét toàn bộ `roleNames` thay vì mỗi `roleName` (role chính) để nhân sự kiêm
 * nhiệm (vd SALES_STAFF + INSPECTOR_STAFF) không bị chặn nhầm.
 */

/** Trang đầu tiên của nhân viên giao nhận: hồ sơ chờ nhận xe. */
export const DELIVERY_HOME = `${ADMIN_PATHS.sellRequests}?trang-thai=AWAITING_HANDOVER`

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

export const canEnterAdminArea = (user) => hasAnyRole(user, SELL_REQUEST_ROLES)

/** Chỉ làm giao nhận. Người kiêm vai trò khác dùng khu quản trị theo vai trò kia. */
export const isDeliveryOnly = (user) => hasAnyRole(user, [ROLES.DELIVERY_STAFF]) && !hasAnyRole(user, ADMIN_AREA_ROLES)

/**
 * Trang trong /admin mà người này được mở. Trang mới thêm sau này mặc định bị chặn với giao nhận.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F58
 */
export const canOpenAdminPath = (user, pathname) => canEnterAdminArea(user)
  && (!isDeliveryOnly(user) || pathname === ADMIN_PATHS.sellRequests || pathname.startsWith(`${ADMIN_PATHS.sellRequests}/`))

/**
 * Trang nội bộ mở sau khi nhân sự đăng nhập; null với khách hàng (trang đăng nhập tự xử lý).
 *
 * @ears .sdd/features/role-restructure/SPEC.md#REQ-F03
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F58
 * @param {object} user
 * @param {{ pathname?: string, search?: string, hash?: string }} [from] Trang đang mở trước khi bị yêu cầu đăng nhập.
 * @param {string} adminHome Trang mặc định của khu quản trị.
 */
export function staffDestination(user, from, adminHome) {
  if (!canEnterAdminArea(user)) return null
  if (from?.pathname?.startsWith('/admin/') && canOpenAdminPath(user, from.pathname)) {
    return `${from.pathname}${from.search || ''}${from.hash || ''}`
  }
  return isDeliveryOnly(user) ? DELIVERY_HOME : adminHome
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

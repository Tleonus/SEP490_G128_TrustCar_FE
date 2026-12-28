/**
 * Nguồn duy nhất của tên vai trò và nhãn hiển thị ở frontend. Tên phải khớp `Roles` của backend
 * (src/constants/appConstants.js). Khách chưa đăng nhập (GUEST) không có tài khoản nên không nằm ở đây.
 *
 * @ears .sdd/features/role-restructure/SPEC.md#REQ-F01
 */
export const ROLES = Object.freeze({
  MANAGER: 'MANAGER',
  SALES_STAFF: 'SALES_STAFF',
  INSPECTOR_STAFF: 'INSPECTOR_STAFF',
  DELIVERY_STAFF: 'DELIVERY_STAFF',
  CUSTOMER: 'CUSTOMER',
})

export const ROLE_LABELS = Object.freeze({
  [ROLES.MANAGER]: 'Quản lý',
  [ROLES.SALES_STAFF]: 'Nhân viên bán hàng',
  [ROLES.INSPECTOR_STAFF]: 'Nhân viên kiểm định',
  [ROLES.DELIVERY_STAFF]: 'Nhân viên giao nhận',
  [ROLES.CUSTOMER]: 'Khách hàng',
})

/** Nghiệp vụ showroom: kho xe, bán hàng, cọc, lịch hẹn, nội dung. */
export const DESK_ROLES = Object.freeze([ROLES.MANAGER, ROLES.SALES_STAFF])

/** Vào được cả khu /admin; từng trang tự giới hạn thêm theo vai trò. */
export const ADMIN_AREA_ROLES = Object.freeze([ROLES.MANAGER, ROLES.SALES_STAFF, ROLES.INSPECTOR_STAFF])

/** Hồ sơ khách bán xe là trang duy nhất trong /admin mà DELIVERY_STAFF mở được. */
export const SELL_REQUEST_ROLES = Object.freeze([...ADMIN_AREA_ROLES, ROLES.DELIVERY_STAFF])

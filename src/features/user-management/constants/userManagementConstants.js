import { ROLES, ROLE_LABELS } from '../../../constants/roles'

/** Nhãn tiếng Việt của vai trò; tên lạ được hiện nguyên văn. */
export function roleLabel(roleName) {
  return ROLE_LABELS[roleName] || roleName
}

/** Màu badge theo role — tông giống các màn quản trị hiện có. */
export function roleBadgeClass(roleName) {
  switch (roleName) {
    case ROLES.MANAGER: return 'badgeAdmin'
    case ROLES.INSPECTOR_STAFF: return 'badgeInspector'
    case ROLES.SALES_STAFF: return 'badgeSales'
    case ROLES.DELIVERY_STAFF: return 'badgeDelivery'
    default: return 'badgeDefault'
  }
}

import { ADMIN_AREA_ROLES } from '../../constants/roles'
import { hasAnyRole } from '../../utils/roles'

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F10 */
export function canReadSellRequests(user) {
  return hasAnyRole(user, ADMIN_AREA_ROLES)
}

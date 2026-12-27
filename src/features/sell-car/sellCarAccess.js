import { DESK_ROLES, ROLES } from '../../constants/roles'
import { hasAnyRole } from '../../utils/roles'

export function canReadSellRequests(user) {
  return hasAnyRole(user, DESK_ROLES)
}

// Demo mapping pending the API capability contract.
export function canReadProcurement(user) {
  return hasAnyRole(user, [ROLES.MANAGER])
}

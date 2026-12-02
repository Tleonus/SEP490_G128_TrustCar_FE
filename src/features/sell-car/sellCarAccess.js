import { hasAnyRole } from '../../utils/roles'

export function canReadSellRequests(user) {
  return hasAnyRole(user, ['ADMIN', 'SALES_STAFF'])
}

// Demo mapping pending the API capability contract.
export function canReadProcurement(user) {
  return hasAnyRole(user, ['ADMIN'])
}

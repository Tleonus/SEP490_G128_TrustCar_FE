import { describe, expect, it } from 'vitest'
import {
  addedRoles,
  buildRoleIdsPayload,
  removedRoles,
  requiresManagerRemovalReason,
  validateManagerRemoval,
  validateRoleSelection,
} from './roleSelection'

const ROLES = [
  { _id: 'id-admin', name: 'MANAGER' },
  { _id: 'id-sales', name: 'SALES_STAFF' },
  { _id: 'id-insp', name: 'INSPECTOR_STAFF' },
]

describe('buildRoleIdsPayload', () => {
  it('giữ role chính ở đầu khi vẫn được chọn', () => {
    expect(buildRoleIdsPayload(['INSPECTOR_STAFF', 'SALES_STAFF'], 'SALES_STAFF', ROLES))
      .toEqual(['id-sales', 'id-insp'])
  })

  it('đưa role được chọn đầu tiên lên đầu khi role chính bị bỏ', () => {
    expect(buildRoleIdsPayload(['INSPECTOR_STAFF', 'MANAGER'], 'SALES_STAFF', ROLES))
      .toEqual(['id-insp', 'id-admin'])
  })

  it('bỏ qua tên role không tồn tại trong danh sách gán được', () => {
    expect(buildRoleIdsPayload(['SALES_STAFF', 'CUSTOMER'], null, ROLES))
      .toEqual(['id-sales'])
  })

  it('trả mảng rỗng khi không chọn gì', () => {
    expect(buildRoleIdsPayload([], 'MANAGER', ROLES)).toEqual([])
  })

  it('một role duy nhất vẫn giữ đúng id', () => {
    expect(buildRoleIdsPayload(['INSPECTOR_STAFF'], null, ROLES)).toEqual(['id-insp'])
  })
})

describe('removedRoles / addedRoles', () => {
  it('tính đúng phần bị bỏ và phần được thêm', () => {
    expect(removedRoles(['SALES_STAFF'], ['SALES_STAFF', 'INSPECTOR_STAFF'])).toEqual([])
    expect(addedRoles(['SALES_STAFF'], ['SALES_STAFF', 'INSPECTOR_STAFF'])).toEqual(['INSPECTOR_STAFF'])
    expect(removedRoles(['SALES_STAFF', 'INSPECTOR_STAFF'], ['INSPECTOR_STAFF'])).toEqual(['SALES_STAFF'])
  })

  it('an toàn với mảng undefined', () => {
    expect(removedRoles(undefined, ['INSPECTOR_STAFF'])).toEqual([])
    expect(addedRoles(undefined, ['INSPECTOR_STAFF'])).toEqual(['INSPECTOR_STAFF'])
  })
})

describe('validateRoleSelection', () => {
  it('báo lỗi khi không chọn role nào', () => {
    expect(validateRoleSelection([])).toMatch(/ít nhất một vai trò/)
    expect(validateRoleSelection(null)).toMatch(/ít nhất một vai trò/)
  })

  it('hợp lệ khi có ít nhất một role', () => {
    expect(validateRoleSelection(['INSPECTOR_STAFF'])).toBeNull()
  })
})

describe('thu hồi role MANAGER', () => {
  it('chỉ cần lý do khi bỏ MANAGER', () => {
    expect(requiresManagerRemovalReason(['MANAGER'], ['SALES_STAFF'])).toBe(true)
    expect(requiresManagerRemovalReason(['MANAGER', 'SALES_STAFF'], ['SALES_STAFF'])).toBe(true)
    expect(requiresManagerRemovalReason(['SALES_STAFF'], ['SALES_STAFF', 'INSPECTOR_STAFF'])).toBe(false)
    expect(requiresManagerRemovalReason(['MANAGER'], ['MANAGER', 'INSPECTOR_STAFF'])).toBe(false)
    expect(requiresManagerRemovalReason(undefined, ['INSPECTOR_STAFF'])).toBe(false)
  })

  it('bắt buộc lý do khác rỗng khi bỏ MANAGER', () => {
    expect(validateManagerRemoval(['MANAGER'], ['SALES_STAFF'], ''))
      .toMatch(/lý do thu hồi/)
    expect(validateManagerRemoval(['MANAGER'], ['SALES_STAFF'], '   '))
      .toMatch(/lý do thu hồi/)
    expect(validateManagerRemoval(['MANAGER'], ['SALES_STAFF'], 'Chuyển sang kinh doanh'))
      .toBeNull()
  })

  it('không đòi lý do khi không đụng tới MANAGER', () => {
    expect(validateManagerRemoval(['SALES_STAFF'], ['SALES_STAFF', 'INSPECTOR_STAFF'], '')).toBeNull()
    expect(validateManagerRemoval(['MANAGER'], ['MANAGER'], '')).toBeNull()
  })
})

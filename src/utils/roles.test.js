import { describe, expect, it } from 'vitest'
import { ROLES, ROLE_LABELS } from '../constants/roles'
import { canEnterAdminArea, hasOnlyUnknownRoles, outsideAdminPath, rolesOf, staffDestination } from './roles'

const as = (...roleNames) => ({ roleName: roleNames[0], roleNames })
const HOME = '/admin/overview'

describe('bộ vai trò (REQ-F01)', () => {
  it('có đúng năm vai trò, mỗi vai trò một nhãn', () => {
    expect(Object.values(ROLES).sort()).toEqual(['CUSTOMER', 'DELIVERY_STAFF', 'INSPECTOR_STAFF', 'MANAGER', 'SALES_STAFF'])
    expect(ROLE_LABELS).toEqual({
      MANAGER: 'Quản lý', SALES_STAFF: 'Nhân viên bán hàng', INSPECTOR_STAFF: 'Nhân viên kiểm định',
      DELIVERY_STAFF: 'Nhân viên giao nhận', CUSTOMER: 'Khách hàng',
    })
  })
})

describe('vào khu quản trị (REQ-F02, F04, F05)', () => {
  it.each([['MANAGER'], ['SALES_STAFF'], ['INSPECTOR_STAFF']])('%s vào được', (role) => {
    expect(canEnterAdminArea(as(role))).toBe(true)
    expect(canEnterAdminArea({ roleName: role })).toBe(true)
  })
  it.each([['DELIVERY_STAFF', '/profile'], ['CUSTOMER', '/'], ['ADMIN', '/'], ['INSPECTOR', '/']])('%s bị đưa ra %s', (role, path) => {
    expect(canEnterAdminArea(as(role))).toBe(false)
    expect(outsideAdminPath(as(role))).toBe(path)
  })
  it('tài khoản kiêm nhiệm vào được dù vai trò chính là DELIVERY_STAFF', () => {
    expect(canEnterAdminArea(as('DELIVERY_STAFF', 'SALES_STAFF'))).toBe(true)
  })
  it('chưa có tài khoản thì không có vai trò', () => {
    expect(rolesOf(null)).toEqual([])
    expect(canEnterAdminArea(null)).toBe(false)
  })
})

describe('trang sau đăng nhập (REQ-F03)', () => {
  it('nhân sự có khu quản trị: về đúng trang /admin đang mở, không thì trang mặc định', () => {
    expect(staffDestination(as('MANAGER'), undefined, HOME)).toBe(HOME)
    expect(staffDestination(as('SALES_STAFF'), { pathname: '/admin/deposits', search: '?page=2', hash: '#a' }, HOME)).toBe('/admin/deposits?page=2#a')
    expect(staffDestination(as('INSPECTOR_STAFF'), { pathname: '/xe' }, HOME)).toBe(HOME)
  })
  it('DELIVERY_STAFF luôn về hồ sơ, kể cả khi mở link /admin', () => {
    expect(staffDestination(as('DELIVERY_STAFF'), undefined, HOME)).toBe('/profile')
    expect(staffDestination(as('DELIVERY_STAFF'), { pathname: '/admin/deposits' }, HOME)).toBe('/profile')
  })
  it('khách hàng: để trang đăng nhập tự xử lý', () => {
    expect(staffDestination(as('CUSTOMER'), { pathname: '/admin/deposits' }, HOME)).toBeNull()
  })
})

describe('phiên cũ (REQ-F09)', () => {
  it.each([[as('ADMIN')], [as('INSPECTOR')], [{ roleName: 'ADMIN' }], [as('constructor')]])('%j phải đăng nhập lại', (user) => {
    expect(hasOnlyUnknownRoles(user)).toBe(true)
  })
  it.each([[null], [{}], [as('MANAGER')], [as('CUSTOMER')], [as('ADMIN', 'SALES_STAFF')]])('%j được giữ', (user) => {
    expect(hasOnlyUnknownRoles(user)).toBe(false)
  })
})

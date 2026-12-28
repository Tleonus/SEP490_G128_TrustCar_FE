import { describe, expect, it } from 'vitest'
import { ROLES, ROLE_LABELS } from '../constants/roles'
import { canEnterAdminArea, canOpenAdminPath, DELIVERY_HOME, hasOnlyUnknownRoles, isDeliveryOnly, rolesOf, staffDestination } from './roles'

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
  it.each([['MANAGER'], ['SALES_STAFF'], ['INSPECTOR_STAFF']])('%s vào được mọi trang', (role) => {
    expect(canEnterAdminArea(as(role))).toBe(true)
    expect(canEnterAdminArea({ roleName: role })).toBe(true)
    expect(canOpenAdminPath(as(role), '/admin/trang-moi')).toBe(true)
  })
  it.each([['CUSTOMER'], ['ADMIN'], ['INSPECTOR']])('%s không vào được', (role) => {
    expect(canEnterAdminArea(as(role))).toBe(false)
    expect(canOpenAdminPath(as(role), '/admin/yeu-cau-ban')).toBe(false)
  })
  it('DELIVERY_STAFF chỉ mở được yêu cầu bán xe', () => {
    const user = as('DELIVERY_STAFF')
    for (const path of ['/admin/yeu-cau-ban', '/admin/yeu-cau-ban/abc']) expect(canOpenAdminPath(user, path)).toBe(true)
    for (const path of ['/admin', '/admin/overview', '/admin/base-settings', '/admin/yeu-cau-ban-khac', '/admin/chung-nhan']) {
      expect(canOpenAdminPath(user, path)).toBe(false)
    }
  })
  it('tài khoản kiêm nhiệm dùng khu quản trị theo vai trò kia', () => {
    const user = as('DELIVERY_STAFF', 'SALES_STAFF')
    expect(isDeliveryOnly(user)).toBe(false)
    expect(canOpenAdminPath(user, '/admin/overview')).toBe(true)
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
  it('DELIVERY_STAFF về danh sách chờ nhận xe, hoặc đúng hồ sơ đang mở', () => {
    expect(staffDestination(as('DELIVERY_STAFF'), undefined, HOME)).toBe(DELIVERY_HOME)
    expect(staffDestination(as('DELIVERY_STAFF'), { pathname: '/admin/deposits' }, HOME)).toBe(DELIVERY_HOME)
    expect(staffDestination(as('DELIVERY_STAFF'), { pathname: '/admin/yeu-cau-ban/abc' }, HOME)).toBe('/admin/yeu-cau-ban/abc')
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

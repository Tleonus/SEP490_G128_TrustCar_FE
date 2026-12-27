import { describe, expect, it } from 'vitest'
import { inspectionPermissions } from '../hooks/useInspectionAccess'
import { getInspectionCarTitle, getQueueStatus } from './inspectionVehicle'

describe('Quyền kiểm định showroom', () => {
  it('chỉ Inspector được chấm và nộp dù Admin hoặc Sales có quyền cũ', () => {
    const permissions = ['inspection:read', 'inspection:write', 'inspection:submit', 'inspection:admin']
    expect(inspectionPermissions({ roleNames: ['MANAGER'], permissions })).toEqual({
      read: false, write: false, submit: false, certificates: true,
    })
    expect(inspectionPermissions({ roleNames: ['SALES_STAFF'], permissions })).toEqual({
      read: false, write: false, submit: false, certificates: true,
    })
    expect(inspectionPermissions({ roleNames: ['SALES_STAFF', 'MANAGER', 'INSPECTOR_STAFF'], permissions })).toEqual({
      read: true, write: true, submit: true, certificates: true,
    })
  })

  it('tôn trọng quyền thực của profile khi các role đã được nạp', () => {
    expect(inspectionPermissions({ roleNames: ['INSPECTOR_STAFF'], roles: [{ permissions: ['inspection:read'] }] })).toEqual({
      read: true, write: false, submit: false, certificates: true,
    })
  })
})

describe('Trạng thái hàng đợi', () => {
  it('ưu tiên phiếu đang mở và chỉ cho xem phiếu cũ đang chờ', () => {
    expect(getQueueStatus({ inspectionStatus: 'NEW', openInspection: { status: 'DRAFT' } }).openLabel).toBe('Tiếp tục kiểm định')
    const legacy = getQueueStatus({ inspectionStatus: 'IN_PROGRESS', openInspection: { status: 'PENDING_APPROVAL' } })
    expect(legacy.openLabel).toBe('Xem hồ sơ')
    expect(legacy.startLabel).toBeUndefined()
  })

  it('phân biệt xe mới, xe rớt và xe bị thiếu phiếu mở', () => {
    expect(getQueueStatus({ inspectionStatus: 'NEW' }).startLabel).toBe('Bắt đầu kiểm định')
    expect(getQueueStatus({ inspectionStatus: 'FAILED' }).startLabel).toBe('Kiểm định lại')
    expect(getQueueStatus({ inspectionStatus: 'IN_PROGRESS' }).label).toBe('Cần kiểm tra dữ liệu')
    expect(getInspectionCarTitle({ make: 'Mazda', model: '3 · Chờ duyệt', variant: '1.5' })).toBe('Mazda 3 1.5')
  })
})

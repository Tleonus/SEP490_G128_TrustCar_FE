import { describe, expect, it } from 'vitest'
import { staffActionError } from './staffActionError'

const response = (data) => ({ response: { data } })

describe('staffActionError (REQ-F08)', () => {
  it('dịch lỗi MANAGER cuối cùng và thiếu lý do', () => {
    expect(staffActionError(response({ code: 'LAST_ADMIN', message: 'Cannot remove…' }), 'x')).toBe('Phải còn ít nhất một Quản lý đang hoạt động.')
    expect(staffActionError(response({ code: 'REASON_REQUIRED', message: 'A reason…' }), 'x')).toBe('Vui lòng nhập lý do thu hồi vai trò Quản lý.')
  })
  it('lỗi khác: giữ câu của backend, không có thì dùng câu mặc định', () => {
    expect(staffActionError(response({ code: 'CONFLICT', message: 'Trùng.' }), 'x')).toBe('Trùng.')
    expect(staffActionError(new Error('Network Error'), 'Thao tác thất bại.')).toBe('Thao tác thất bại.')
  })
})

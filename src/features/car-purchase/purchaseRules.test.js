import { describe, expect, it } from 'vitest'
import { submissionFor } from '../sell-car/sellRequestRules'
import {
  customerActions, depositLabel, historyNote, historyTitle, milestones, needsFreshCopy, nextStep, openVisitFor, policyChanged,
  purchaseErrorText, purchaseFormErrors, staffActions, statusView,
} from './purchaseRules'

const NOW = Date.parse('2026-12-20T03:00:00Z')
const LATER = '2026-12-22T10:00:00+07:00'
const request = (changes) => ({
  status: 'SUBMITTED', depositState: null, depositChoice: null, handler: { id: 's1', name: 'Lan' }, policy: null, visit: { scheduledAt: LATER }, ...changes,
})
const policy = { version: 'v1', acceptedAt: null }
const failure = (code, status = 409, extra = {}) => ({ response: { status, data: { code, ...extra } } })
const [sales, manager, inspector] = ['SALES_STAFF', 'MANAGER', 'INSPECTOR_STAFF'].map((roleName) => ({ _id: 's1', roleName }))

describe('nút của khách', () => {
  it('chờ chọn cọc thì có đủ hai lựa chọn', () => {
    expect(customerActions(request({ status: 'DEPOSIT_OFFERED', policy }))).toMatchObject({ choose: true, deposit: true, skip: true, cancel: true, pay: false })
  })
  it('đã chọn không cọc vẫn cọc lại được khi còn chính sách, không hỏi chọn nữa', () => {
    expect(customerActions(request({ status: 'VISIT_READY', depositChoice: 'NO_DEPOSIT', policy }))).toMatchObject({ choose: false, deposit: true, skip: false })
    expect(customerActions(request({ status: 'VISIT_READY', policy: null })).deposit).toBe(false)
  })
  it('đang giữ tiền cọc thì thay nút hủy bằng cách liên hệ', () => {
    const paid = customerActions(request({ status: 'VISIT_READY', depositState: 'PAID', policy: { ...policy, acceptedAt: LATER } }))
    expect(paid).toMatchObject({ cancel: false, contact: true, deposit: false })
    expect(customerActions(request({ status: 'CANCELLED', depositState: 'REFUND_PENDING' }))).toMatchObject({ cancel: false, contact: false })
  })
})

describe('nút của nhân viên', () => {
  it('nhân viên bán hàng chỉ làm đơn của mình hoặc đơn chưa có người', () => {
    expect(staffActions(request(), sales)).toMatchObject({ confirm: true, cancel: true, reassign: false })
    expect(staffActions(request({ handler: { id: 's2' } }), sales)).toMatchObject({ confirm: false, cancel: false, moveVisit: false })
    expect(staffActions(request({ handler: null }), sales).confirm).toBe(true)
  })
  it('Manager làm mọi đơn và giao lại được; vai trò khác không có nút nào', () => {
    expect(staffActions(request({ handler: { id: 's2' } }), manager)).toMatchObject({ confirm: true, reassign: true })
    expect(Object.values(staffActions(request({ handler: null }), inspector)).every((can) => can === false)).toBe(true)
  })
  it('chỉ ghi cọc khi có chính sách và chưa giữ tiền', () => {
    expect(staffActions(request({ status: 'DEPOSIT_OFFERED', policy }), sales)).toMatchObject({ recordDeposit: true, confirmPayment: false })
    expect(staffActions(request({ status: 'DEPOSIT_PENDING', depositState: 'PENDING' }), sales)).toMatchObject({ recordDeposit: false, confirmPayment: true, moveVisit: false })
    expect(staffActions(request({ status: 'VISIT_READY', depositState: 'PAID', policy }), sales)).toMatchObject({ recordDeposit: false, cancel: false, moveVisit: true })
  })
})

describe('câu chữ', () => {
  it('trạng thái nói theo người xem, trạng thái lạ không làm hỏng trang', () => {
    expect(statusView('DEPOSIT_OFFERED').label).toBe('Chờ bạn chọn cọc')
    expect(statusView('DEPOSIT_OFFERED', { staff: true }).label).toBe('Chờ khách chọn cọc')
    expect(statusView('LATER')).toEqual({ label: 'Đang cập nhật', tone: 'wait' })
    expect([depositLabel({ depositChoice: 'NO_DEPOSIT' }), depositLabel({ depositState: 'PAID' }), depositLabel({})]).toEqual(['Không cọc', 'Đã nhận cọc', 'Chưa cọc'])
  })
  it('việc cần làm theo trạng thái, tiền cọc và giờ hẹn', () => {
    expect(nextStep(request({ status: 'VISIT_READY', depositState: 'PAID' }), NOW)).toContain('đang được giữ')
    expect(nextStep(request({ status: 'VISIT_READY' }), NOW)).toContain('chưa được giữ')
    expect(nextStep(request({ status: 'VISIT_READY' }), Date.parse(LATER))).toContain('Đã qua giờ hẹn')
    expect(nextStep(request({ status: 'CANCELLED', depositState: 'REFUND_PENDING' }), NOW)).toContain('hoàn cọc')
  })
  it('đơn hủy dừng ở mốc đã tới', () => {
    expect(milestones({ status: 'VISIT_READY', history: [] })).toMatchObject({ current: 3, cancelled: false })
    expect(milestones({ status: 'CANCELLED', history: [{ action: 'CANCEL', from: 'DEPOSIT_PENDING' }] })).toMatchObject({ current: 2, cancelled: true })
  })
  it('lịch sử nêu nguyên nhân và lý do', () => {
    expect(historyTitle({ action: 'CONFIRM' })).toContain('xác nhận lịch')
    expect(historyTitle({ action: 'LATER' })).toBe('Cập nhật đơn')
    expect(historyNote({ cause: 'CAR_UNAVAILABLE', reason: 'Đổi ý' })).toBe('Xe không còn bán. Lý do: Đổi ý')
    expect(historyNote({})).toBe('')
  })
})

describe('gửi đơn', () => {
  const visit = (changes) => ({ status: 'CONFIRMED', scheduledAt: LATER, appointments: [{ status: 'CONFIRMED', car: { _id: 'c1' } }], ...changes })
  it('dùng lịch còn mở của đúng xe', () => {
    expect(openVisitFor([visit()], 'c1', NOW)).toBeTruthy()
    expect(openVisitFor([visit()], 'c2', NOW)).toBeNull()
    expect(openVisitFor([visit()], 'c1', Date.parse(LATER))).toBeNull()
    expect(openVisitFor([visit({ appointments: [{ status: 'CANCELLED', car: { _id: 'c1' } }] })], 'c1', NOW)).toBeNull()
  })
  it('báo lỗi đúng ô', () => {
    expect(purchaseFormErrors({ contactPhone: '0912 345 678', note: '' }, { hasSlot: true })).toEqual({})
    expect(Object.keys(purchaseFormErrors({ contactPhone: '123', note: 'a'.repeat(501) }, { hasSlot: false }))).toEqual(['contactPhone', 'note', 'scheduledAt'])
  })
  it('gửi lại cùng nội dung thì giữ mã gửi, đổi nội dung thì mã mới', () => {
    let next = 0
    const makeId = () => `ref-${next += 1}`
    const first = submissionFor(null, { carId: 'c1' }, makeId)
    expect(submissionFor(first, { carId: 'c1' }, makeId).requestRef).toBe('ref-1')
    expect(submissionFor(first, { carId: 'c1', note: 'x' }, makeId).requestRef).toBe('ref-2')
  })
})

describe('mã lỗi', () => {
  it('mỗi nhóm mã có câu tiếng Việt', () => {
    expect(purchaseErrorText({})).toContain('kết nối')
    expect(purchaseErrorText(failure('POLICY_SLIP_REQUIRED', 422))).toContain('phiếu chính sách')
    expect(purchaseErrorText(failure('FORBIDDEN', 403))).toContain('không có quyền')
    expect(purchaseErrorText(failure('APPOINTMENT_LIMIT_REACHED'))).toContain('2 lượt')
    expect(purchaseErrorText(failure('DEPOSIT_CAR_ALREADY_RESERVED'))).toContain('khách hàng khác')
    expect(purchaseErrorText(failure('VALIDATION_ERROR', 422, { errors: [{ field: 'note', message: 'Tối đa 500 ký tự.' }] }))).toBe('Tối đa 500 ký tự.')
    expect(purchaseErrorText(failure('LATER', 500))).toContain('chưa thể xử lý')
  })
  it('biết khi nào phải tải lại đơn hoặc đọc lại chính sách', () => {
    expect(needsFreshCopy(failure('PURCHASE_STATE_CONFLICT'))).toBe(true)
    expect(needsFreshCopy(failure('REASON_REQUIRED', 422))).toBe(false)
    expect(policyChanged(failure('DEPOSIT_POLICY_CHANGED'))).toBe(true)
  })
})

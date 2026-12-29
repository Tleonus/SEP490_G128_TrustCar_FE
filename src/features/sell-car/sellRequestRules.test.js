import { describe, expect, test } from 'vitest'
import {
  actionLabel, canHandleSellRequests, checklistResultLabel, customerActions, customerNextStep, findQuoteErrors, formatRange,
  initialReview, isContactPhone, needsFreshCopy, priceChanged, reviewCommand, SELL_REQUEST_STATUS, sellRequestErrorText, staffActions, statusView,
  stalePriceKeys, submissionFor, vehicleFacts, vehicleTitle,
} from './sellRequestRules'

const statuses = Object.keys(SELL_REQUEST_STATUS)
const visit = { scheduledAt: '2026-12-31T03:00:00.000Z' }
const beforeVisit = Date.parse(visit.scheduledAt) - 1
const only = (actions) => Object.keys(actions).filter((name) => actions[name])
const user = (id, ...roleNames) => ({ _id: id, roleNames })
const failure = (code, status = 409) => ({ response: { status, data: { code } } })

describe('khách', () => {
  test.each([
    ['SUBMITTED', ['withdraw']], ['IN_REVIEW', ['withdraw']], ['QUOTED', ['accept', 'withdraw']],
    ['VISIT_SCHEDULED', ['reschedule', 'withdraw']], ['REJECTED', []], ['WITHDRAWN', []],
    ['VISIT_MISSED', ['reschedule', 'withdraw']], ['INSPECTING', ['withdraw']], ['OFFERED', ['decide', 'withdraw']], ['SALE_AGREED', ['withdraw']],
    ['PURCHASE_REVIEW', ['withdraw']], ['CONSIGNMENT_REQUESTED', ['withdraw']], ['PURCHASE_APPROVED', []], ['RETURNED', []], ['LATER', []],
    ['CONTRACT_REVIEW', ['withdraw']], ['CONTRACT_APPROVED', ['withdraw']], ['CONTRACT_SIGNED', ['askShowroom']],
    ['AWAITING_HANDOVER', ['askShowroom']], ['HANDOVER_REVIEW', ['askShowroom']], ['CONSIGNMENT_ACTIVE', ['askShowroom']],
  ])('%s có nút %j', (status, expected) => {
    expect(only(customerActions({ status, visit }, beforeVisit))).toEqual(expected)
    expect(customerNextStep(status)).not.toBe('')
  })

  test('xe đang ký gửi thì nói đúng xe ở đâu', () => {
    expect(customerNextStep('CONSIGNMENT_ACTIVE')).toContain('giữ xe')
    expect(customerNextStep('CONSIGNMENT_ACTIVE', { atShowroom: true })).toContain('ở showroom')
    expect(statusView('CONSIGNMENT_ACTIVE', { staff: true, atShowroom: true }).label).toBe('Đang ký gửi, xe tại showroom')
    expect(statusView('CONSIGNMENT_ACTIVE', { staff: true, atShowroom: false }).label).toBe('Đang ký gửi, khách giữ xe')
  })

  test('hết nút đổi ngày khi tới giờ hẹn', () => {
    expect(customerActions({ status: 'VISIT_SCHEDULED', visit }, beforeVisit + 1).reschedule).toBe(false)
  })

  test.each(['0912345678', '+84912345678', '091 234 5678'])('nhận số điện thoại %s', (value) => expect(isContactPhone(value)).toBe(true))
  test.each(['', null, '12345', '0112345678', 'abc'])('không nhận %s', (value) => expect(isContactPhone(value)).toBe(false))

  test('thử lại cùng nội dung giữ mã gửi, đổi nội dung thì có mã mới', () => {
    let count = 0
    const makeId = () => `ref-${count += 1}`
    const first = submissionFor(null, { phone: '1' }, makeId)
    expect(submissionFor(first, { phone: '1' }, makeId)).toBe(first)
    expect(submissionFor(first, { phone: '2' }, makeId).requestRef).toBe('ref-2')
  })

  test('chỉ chọn khóa lưu giá cũ để xóa', () => {
    const keep = ['trustcar:cpo-assessment:user-1', 'other']
    expect(stalePriceKeys([...keep, 'trustcar:cpo-assessment:user-1:a1:valuation'])).toEqual(['trustcar:cpo-assessment:user-1:a1:valuation'])
  })
})

describe('nhân viên', () => {
  const inspector = user('i1', 'INSPECTOR_STAFF')
  const mine = { id: 'i1' }
  /** Nút của phần hợp đồng nằm ở contractRules. */
  const contractStatuses = { CONTRACT_REVIEW: [], CONTRACT_APPROVED: [], CONTRACT_SIGNED: [], AWAITING_HANDOVER: [], HANDOVER_REVIEW: [], CONSIGNMENT_ACTIVE: [] }
  const byStatus = (account, assignee) => Object.fromEntries(statuses.map((status) => [
    status, only(staffActions({ status, assignee: status === 'SUBMITTED' ? null : assignee }, account)),
  ]))

  test('người nhận xử lý được hồ sơ của mình', () => {
    expect(byStatus(inspector, mine)).toEqual({
      SUBMITTED: ['claim'], IN_REVIEW: ['review', 'quote', 'reject'], QUOTED: ['quote'], VISIT_SCHEDULED: ['recordVisit'], REJECTED: [], WITHDRAWN: [],
      VISIT_MISSED: [], INSPECTING: ['inspect', 'returnCar'], OFFERED: ['revise'], SALE_AGREED: ['revise', 'sendPurchase'], PURCHASE_REVIEW: [],
      PURCHASE_APPROVED: [], CONSIGNMENT_REQUESTED: [], RETURNED: [], ...contractStatuses,
    })
  })

  test('nhân viên kiểm định khác chỉ nhận được hồ sơ mới', () => {
    expect(byStatus(inspector, { id: 'i2' })).toMatchObject({ SUBMITTED: ['claim'], IN_REVIEW: [], QUOTED: [] })
  })

  test('quản lý xử lý mọi hồ sơ và giao lại', () => {
    expect(byStatus(user('m1', 'MANAGER'), { id: 'i2' })).toEqual({
      SUBMITTED: ['claim'], IN_REVIEW: ['review', 'quote', 'reject', 'reassign'], QUOTED: ['quote', 'reassign'],
      VISIT_SCHEDULED: ['reassign', 'recordVisit'], REJECTED: [], WITHDRAWN: [], VISIT_MISSED: ['reassign'],
      INSPECTING: ['reassign', 'inspect', 'returnCar'], OFFERED: ['reassign', 'revise'], SALE_AGREED: ['reassign', 'revise', 'sendPurchase'],
      PURCHASE_REVIEW: ['reassign', 'decidePurchase', 'approvePurchase'], PURCHASE_APPROVED: [], CONSIGNMENT_REQUESTED: ['reassign'], RETURNED: [], ...contractStatuses,
    })
  })

  test('chỉ trả xe sau khi khách đồng ý bán nếu Manager đã từ chối', () => {
    const request = { status: 'SALE_AGREED', assignee: mine, purchase: { status: 'REJECTED' } }
    expect(only(staffActions(request, inspector))).toEqual(['revise', 'returnCar', 'sendPurchase'])
  })

  test('Manager lập giá thì từ chối được nhưng không tự duyệt được', () => {
    const request = { status: 'PURCHASE_REVIEW', assignee: mine, offers: [{ offeredBy: { id: 'm2' } }, { offeredBy: { id: 'm1' } }] }
    expect(only(staffActions(request, user('m1', 'MANAGER')))).toEqual(['reassign', 'decidePurchase'])
    expect(staffActions(request, user('m2', 'MANAGER')).approvePurchase).toBe(true)
  })

  test('trạng thái chưa biết thì không có nút nào', () => {
    expect(only(staffActions({ status: 'LATER', assignee: mine }, user('m1', 'MANAGER')))).toEqual([])
    expect(statusView('LATER')).toEqual({ label: 'Đang xử lý', tone: undefined })
    expect([statusView('OFFERED').label, statusView('OFFERED', { staff: true }).label]).toEqual(['Đã có giá mua', 'Chờ khách trả lời giá mua'])
  })

  test.each(['SALES_STAFF', 'DELIVERY_STAFF', 'CUSTOMER'])('%s không có nút nào', (role) => {
    expect(Object.values(byStatus(user('i1', role), mine)).flat()).toEqual([])
    expect(canHandleSellRequests(user('i1', role))).toBe(false)
  })

  test('nháp được ưu tiên hơn báo giá gần nhất, không có gì thì để trống', () => {
    const draft = { checklist: [{ id: 'a', label: 'A', result: null }], note: null, range: { minVnd: 1, maxVnd: null } }
    const quote = { checklist: [], note: 'cũ', range: { minVnd: 5, maxVnd: 6 } }
    expect(initialReview({ draft, quotes: [quote] })).toEqual({ checklist: [{ ...draft.checklist[0], note: '' }], note: '', minVnd: 1, maxVnd: null })
    expect(initialReview({ draft: null, quotes: [quote] })).toEqual({ checklist: [], note: 'cũ', minVnd: 5, maxVnd: 6 })
    expect(initialReview({ draft: null })).toEqual({ checklist: [], note: '', minVnd: null, maxVnd: null })
    expect(reviewCommand({ checklist: [{ id: 'a', note: ' Lệch màu ' }, { id: 'b', note: '' }], note: '', minVnd: 1, maxVnd: 2 }, 1).checklist)
      .toEqual([{ id: 'a', note: 'Lệch màu' }, { id: 'b', note: null }])
    expect(reviewCommand({ checklist: [], note: ' ', minVnd: 1, maxVnd: 2 }, 3)).toEqual({ version: 3, checklist: [], note: null, range: { minVnd: 1, maxVnd: 2 } })
  })

  test('chỉ ra đúng chỗ cần sửa trước khi gửi kết quả', () => {
    const done = { id: 'a', label: 'A', result: 'PASS' }
    expect(findQuoteErrors({ checklist: [done], minVnd: 1e7, maxVnd: 1e7 })).toEqual({})
    expect(findQuoteErrors({ checklist: [], minVnd: 1e7, maxVnd: 2e8 })).toEqual({ checklist: expect.any(String) })
    expect(findQuoteErrors({ checklist: [done, { id: 'b', label: 'B', result: null }], minVnd: 1e7, maxVnd: 2e8 }))
      .toEqual({ checklist: 'Còn 1 mục chưa có kết quả.', items: { b: expect.any(String) } })
    expect(findQuoteErrors({ checklist: [{ ...done, result: 'FAIL', note: ' ' }], minVnd: 1e7, maxVnd: 2e8 }).checklist).toBe('Còn 1 mục không đạt chưa có ghi chú.')
    expect(Object.keys(findQuoteErrors({ checklist: [done], minVnd: null, maxVnd: 1.5 }))).toEqual(['minVnd', 'maxVnd'])
    expect(findQuoteErrors({ checklist: [done], minVnd: 3e8, maxVnd: 2e8 })).toEqual({ maxVnd: expect.stringContaining('từ giá thấp nhất') })
    expect(findQuoteErrors({ checklist: [done], minVnd: 520, maxVnd: 2e8 })).toEqual({ minVnd: expect.stringContaining('số 0') })
  })
})

describe('câu chữ', () => {
  test('lỗi có câu tiếng Việt và không lộ nội dung kỹ thuật', () => {
    expect(sellRequestErrorText({ message: 'Network Error' })).toContain('kết nối')
    expect(sellRequestErrorText(failure('MSG05', 403))).toContain('không có quyền')
    expect(sellRequestErrorText(failure('SELL_REQUEST_LIMIT', 429))).toContain('24 giờ')
    expect(sellRequestErrorText({ response: { status: 500, data: '<html>' } })).toContain('Vui lòng thử lại')
  })

  test('lỗi tự duyệt nói rõ cần Manager khác', () => {
    expect(sellRequestErrorText(failure('SELF_APPROVAL_NOT_ALLOWED', 403))).toContain('Manager khác')
  })

  test('chỉ ba lỗi yêu cầu tải lại hồ sơ', () => {
    expect(['SELL_REQUEST_STATE_CONFLICT', 'QUOTE_VERSION_CHANGED', 'OFFER_VERSION_CHANGED'].every((code) => needsFreshCopy(failure(code)))).toBe(true)
    expect(priceChanged(failure('SELL_REQUEST_STATE_CONFLICT'))).toBe(false)
    expect(needsFreshCopy(failure('VALIDATION_ERROR', 422))).toBe(false)
    expect(needsFreshCopy(new Error('offline'))).toBe(false)
  })

  test('giá, xe, mốc và kết quả', () => {
    expect(formatRange({ minVnd: 400000000, maxVnd: 450000000 })).toBe('400.000.000 – 450.000.000\u00a0₫')
    expect(formatRange({ minVnd: 5, maxVnd: 5 })).toBe('5\u00a0₫')
    expect(vehicleTitle({ make: 'Mazda', model: 'CX-5' })).toBe('Mazda CX-5')
    expect(vehicleTitle({ make: 'Mazda', model: 'Mazda 3' })).toBe('Mazda 3')
    expect(vehicleTitle({ make: null, model: null })).toBe('Xe chưa có tên')
    expect(vehicleFacts({ variant: null, year: 2021, mileage: 30000 })).toBe('2021 · 30.000 km')
    expect(actionLabel('QUOTE')).toBe('Gửi giá tham khảo')
    expect(actionLabel('NEW')).toBe('Cập nhật hồ sơ')
    expect(checklistResultLabel('NEEDS_VISIT')).toBe('Cần xem trực tiếp')
    expect(checklistResultLabel(null)).toBe('Chưa có kết quả')
  })
})

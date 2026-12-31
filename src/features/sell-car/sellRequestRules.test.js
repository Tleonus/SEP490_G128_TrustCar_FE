import { describe, expect, test } from 'vitest'
import {
  actionLabel, canHandleSellRequests, canReadSlips, customerActions, customerNextStep, estimateAnswers, findQuoteErrors, formatRange,
  initialReview, isContactPhone, isReappraising, needsFreshCopy, priceChanged, priceGap, quotePrice, reasonError, reviewCommand, SELL_REQUEST_STATUS, sellRequestErrorText, staffActions, statusView,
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
    ['SUBMITTED', ['edit', 'withdraw']], ['IN_REVIEW', ['withdraw']], ['QUOTED', ['accept', 'withdraw']],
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

describe('thẩm định lại và hai giá', () => {
  const quoted = (used) => customerActions({ status: 'QUOTED', reappraisal: { used, max: 2 } }, 0).reappraise
  test('còn lượt thì có nút, hết lượt hoặc hồ sơ cũ thì không', () => {
    expect([quoted(0), quoted(1), quoted(2)]).toEqual([true, true, false])
    expect(customerActions({ status: 'IN_REVIEW', reappraisal: { used: 1, max: 2 } }, 0).reappraise).toBe(false)
  })

  test('đang chờ kết quả mới chỉ khi đã có kết quả trước', () => {
    expect(isReappraising({ status: 'IN_REVIEW', quote: {} })).toBe(true)
    expect(isReappraising({ status: 'IN_REVIEW', quotes: [] })).toBe(false)
    expect(isReappraising({ status: 'QUOTED', quote: {} })).toBe(false)
    expect(customerNextStep('IN_REVIEW', { again: true })).toContain('thẩm định lại')
  })

  test.each([['', 'Nhập lý do'], ['   ', 'Nhập lý do'], ['Giá thấp', 'ít nhất 10'], ['Lốp vừa thay mới', '']])('lý do %j', (value, expected) => {
    expect(reasonError(value)).toContain(expected)
    if (!expected) expect(reasonError(value)).toBe('')
  })

  test('mức chênh và báo giá cũ', () => {
    expect(priceGap(500000000, 480000000)).toEqual({ differenceVnd: -20000000, percent: 4 })
    expect(priceGap(500000000, 500000000)).toEqual({ differenceVnd: 0, percent: 0 })
    expect([priceGap(null, 1), priceGap(1, null)]).toEqual([null, null])
    expect(quotePrice({ priceVnd: 480000000, range: null })).toBe('480.000.000\u00a0₫')
    expect(quotePrice({ priceVnd: null, range: { minVnd: 1, maxVnd: 2 } })).toBe('1 – 2\u00a0₫')
  })

  test('chỉ tính giá gợi ý khi phiếu đủ dữ liệu', () => {
    const fields = [{ id: 'make', required: true }, { id: 'variant', required: false }]
    expect(estimateAnswers({ fields, answers: { make: 'KIA', variant: ' ', other: 1 } })).toEqual({ make: 'KIA', variant: null })
    expect(estimateAnswers({ fields, answers: { make: ' ' } })).toBeNull()
    expect(estimateAnswers({ status: 'BLOCKED', reason: 'OTHER', fields, answers: { make: 'KIA' } })).toBeNull()
    expect(estimateAnswers(null)).toBeNull()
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
      VISIT_MISSED: [], INSPECTING: ['inspect', 'returnCar'], OFFERED: ['recordDecision', 'revise'], SALE_AGREED: ['revise', 'sendPurchase'], PURCHASE_REVIEW: [],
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
      INSPECTING: ['reassign', 'inspect', 'returnCar'], OFFERED: ['reassign', 'recordDecision', 'revise'], SALE_AGREED: ['reassign', 'revise', 'sendPurchase'],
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

  test('Manager ghi câu trả lời thay khách thì không tự duyệt, nhưng hủy được khi chưa gửi duyệt', () => {
    const decision = { channel: 'SHOWROOM', choice: 'SELL', recordedBy: { id: 'm1' } }
    const at = (status, account) => only(staffActions({ status, assignee: mine, decision }, account))
    expect(at('PURCHASE_REVIEW', user('m1', 'MANAGER'))).toEqual(['reassign', 'decidePurchase'])
    expect(at('SALE_AGREED', user('m1', 'MANAGER'))).toContain('cancelDecision')
    expect(at('SALE_AGREED', inspector)).not.toContain('cancelDecision')
  })

  test('chỉ người phụ trách và Manager mở được ảnh phiếu', () => {
    const slips = (account) => canReadSlips({ assignee: mine }, account)
    expect([slips(inspector), slips(user('m1', 'MANAGER')), slips(user('i2', 'INSPECTOR_STAFF')), slips(user('i1', 'SALES_STAFF'))]).toEqual([true, true, false, false])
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
    const item = { id: 'a', label: 'A', score: 7, result: null }
    const draft = { checklist: [item], note: null, priceVnd: null }
    const quote = { checklist: [], note: 'cũ', priceVnd: 5 }
    expect(initialReview({ draft, quotes: [quote] })).toEqual({ checklist: [{ ...item, note: '' }], note: '', priceVnd: null })
    expect(initialReview({ draft: null, quotes: [quote] })).toEqual({ checklist: [], note: 'cũ', priceVnd: 5 })
    expect(initialReview({ draft: null, quotes: [{ checklist: [], range: { minVnd: 1, maxVnd: 2 } }] }).priceVnd).toBeNull()
    expect(reviewCommand({ checklist: [{ id: 'a', note: ' Lệch màu ' }, { id: 'b', note: '' }], note: ' ', priceVnd: 1 }, 3))
      .toEqual({ version: 3, checklist: [{ id: 'a', note: 'Lệch màu' }, { id: 'b', note: null }], note: null, priceVnd: 1 })
  })

  test('chỉ ra đúng chỗ cần sửa trước khi gửi kết quả', () => {
    const done = { id: 'a', label: 'A', score: 8 }
    const open = { id: 'b', label: 'B', score: null }
    expect(findQuoteErrors({ checklist: [done], priceVnd: 1e7 })).toEqual({})
    expect(findQuoteErrors({ checklist: [], priceVnd: 1e8 })).toEqual({ checklist: expect.any(String) })
    expect(findQuoteErrors({ checklist: [done, open], priceVnd: 1e8 })).toEqual({ checklist: 'Còn 1 mục chưa có điểm.', items: { b: expect.any(String) } })
    expect(findQuoteErrors({ checklist: [{ ...done, score: 4, note: ' ' }], priceVnd: 1e8 }).checklist).toBe('Còn 1 mục dưới 5 điểm chưa có ghi chú.')
    expect(Object.keys(findQuoteErrors({ checklist: [done], priceVnd: null }))).toEqual(['priceVnd'])
    expect(findQuoteErrors({ checklist: [done], priceVnd: 520 })).toEqual({ priceVnd: expect.stringContaining('số 0') })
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

  test('lỗi do hồ sơ đã đổi thì tải lại, lỗi khác thì không', () => {
    expect(['SELL_REQUEST_STATE_CONFLICT', 'QUOTE_VERSION_CHANGED', 'OFFER_VERSION_CHANGED', 'SELL_REQUEST_ALREADY_CLAIMED'].every((code) => needsFreshCopy(failure(code)))).toBe(true)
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
  })
})

import { describe, expect, test } from 'vitest'
import { isDecisionCancellable, ownWork, recordBlocker, slipRoom } from './decisionRules'

describe('ghi câu trả lời tại showroom', () => {
  const ready = { choice: 'SELL', slips: [{ id: 's1' }], pending: [], uploading: false, expired: false }

  test.each([
    [{}, ''], [{ slips: [] }, 'Cần ảnh phiếu'], [{ choice: null }, 'Chọn câu trả lời'], [{ uploading: true, pending: [{}] }, 'Đang gửi ảnh'],
    [{ pending: [{}] }, 'chưa gửi được'], [{ expired: true }, 'hết hạn giữ'], [{ expired: true, choice: 'CONSIGN' }, ''], [{ expired: true, choice: 'DECLINE' }, ''],
  ])('%j', (change, text) => {
    const blocker = recordBlocker({ ...ready, ...change })
    if (text) expect(blocker).toContain(text)
    else expect(blocker).toBe('')
  })

  test('tối đa 3 ảnh, tính cả ảnh đang gửi', () => {
    expect([slipRoom([], []), slipRoom([{}], [{}]), slipRoom([{}, {}, {}], [{}])]).toEqual([3, 1, 0])
  })
})

test('chỉ hủy được câu trả lời ghi tại showroom khi chưa có việc nào dựa vào nó', () => {
  const at = (status, choice, change) => isDecisionCancellable({ status, decision: { channel: 'SHOWROOM', choice }, ...change })
  expect([at('SALE_AGREED', 'SELL'), at('CONSIGNMENT_REQUESTED', 'CONSIGN'), at('RETURNED', 'DECLINE')]).toEqual([true, true, true])
  expect(at('CONSIGNMENT_REQUESTED', 'CONSIGN', { contractHandler: { id: 's' } })).toBe(false)
  expect([at('RETURNED', 'SELL'), at('PURCHASE_REVIEW', 'SELL'), at('PURCHASE_APPROVED', 'SELL')]).toEqual([false, false, false])
  expect(isDecisionCancellable({ status: 'SALE_AGREED', decision: { channel: 'WEB', choice: 'SELL' } })).toBe(false)
  expect(isDecisionCancellable({ status: 'SALE_AGREED', decision: null })).toBe(false)
})

test('người lập giá hoặc người ghi thay khách không tự duyệt', () => {
  const request = { offers: [{ offeredBy: { id: 'a' } }], decision: { recordedBy: { id: 'b' } } }
  expect(ownWork(request, 'a')).toContain('lập đề nghị')
  expect(ownWork(request, 'b')).toContain('ghi câu trả lời')
  expect(ownWork(request, 'c')).toBe('')
  expect(ownWork({ decision: { recordedBy: null } }, 'c')).toBe('')
})

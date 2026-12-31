import { expect, it } from 'vitest'
import { amountError, canPay, isPastRefund, isTooFarForDeposit, receiptFacts, signedSlips } from './policyRules'

const NOW = Date.parse('2026-12-20T03:00:00Z')
const DAY = 86400000
const policy = { version: 'v2', minAmountVnd: 7000000, maxAmountVnd: 70000000, visitAt: new Date(NOW + 2 * DAY).toISOString() }

it('chỉ trả được khi đã đồng ý đúng bản chính sách và số tiền hợp lệ', () => {
  expect(canPay({ policy, agreedVersion: 'v2', amount: 7000000 })).toBe(true)
  expect(canPay({ policy, agreedVersion: null, amount: 7000000 })).toBe(false)
  expect(canPay({ policy, agreedVersion: 'v1', amount: 7000000 })).toBe(false)
  expect(canPay({ policy, agreedVersion: 'v2', amount: 6999999 })).toBe(false)
})

it('báo lỗi số tiền theo giới hạn của chính sách', () => {
  expect(amountError(null, policy)).toContain('Nhập')
  expect(amountError(1, policy)).toContain('ít nhất')
  expect(amountError(70000001, policy)).toContain('nhiều nhất')
})

it('đúng 7 ngày thì còn cọc được, quá 7 ngày thì không', () => {
  const at = (ms) => ({ ...policy, visitAt: new Date(NOW + ms).toISOString() })
  expect(isTooFarForDeposit(at(7 * DAY), NOW)).toBe(false)
  expect(isTooFarForDeposit(at(7 * DAY + 1), NOW)).toBe(true)
})

it('biết khi mốc hoàn cọc đã qua', () => {
  const deadline = { refundDeadline: new Date(NOW).toISOString() }
  expect([isPastRefund(deadline, NOW - 1), isPastRefund(deadline, NOW)]).toEqual([false, true])
})

it('phiếu ký cho bản chính sách cũ không còn dùng được', () => {
  const slips = [{ id: 'a', policyVersion: 'v1' }, { id: 'b', policyVersion: 'v2' }]
  expect(signedSlips({ policySlips: slips, policy }).map(({ id }) => id)).toEqual(['b'])
  expect(signedSlips({ policySlips: slips, policy: null })).toEqual([])
})

it('biên nhận bỏ dòng không có dữ liệu', () => {
  const request = { code: 'MX-1', car: { title: 'Kia Sonet', vehicleCode: 'TC-1' }, refundableUntil: null }
  const receipt = { code: 'DC-1', amountVnd: 7000000, paidAt: 'p', holdUntil: 'h', method: 'VNPAY', reference: null }
  const labels = receiptFacts({ receipt, request, formatTime: (value) => value }).map(([label]) => label)
  expect(labels).toContain('Giữ xe đến')
  expect(labels).not.toContain('Mã giao dịch')
  expect(labels).not.toContain('Báo hủy được hoàn cọc trước')
})

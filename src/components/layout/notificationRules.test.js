import { expect, test } from 'vitest'
import { badgeText, notificationLink, notificationText } from './notificationRules'

test('thông báo có câu chữ, sự kiện lạ không làm hỏng danh sách, bấm vào mở đúng hồ sơ', () => {
  expect(notificationText({ event: 'CLAIM' })).toContain('tiếp nhận')
  expect(notificationText({ event: 'QUOTE' })).toContain('thẩm định lần 1')
  expect(notificationText({ event: 'DECLINE_OFFER' })).toContain('theo phiếu bạn ký')
  expect(notificationText({ event: 'LATER' })).toBe('Hồ sơ bán xe có cập nhật')
  expect(notificationLink({ requestId: 'a b' })).toBe('/ban-xe?ho-so=a%20b')
  expect(notificationText({ kind: 'PURCHASE', event: 'CONFIRM' })).toContain('xác nhận lịch xem xe')
  expect(notificationText({ kind: 'PURCHASE', event: 'LATER' })).toBe('Đơn mua xe có cập nhật')
  expect(notificationLink({ kind: 'PURCHASE', requestId: 'a b' })).toBe('/don-mua/a%20b')
  expect([badgeText(3), badgeText(12)]).toEqual(['3', '9+'])
})

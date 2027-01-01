import { describe, expect, test } from 'vitest'
import { formatDate, formatVisit, resultDays, toVisitAt, vietnamDate, visitDays, visitWindow } from './visitTime'

const weeklySchedule = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
  dayOfWeek, isOpen: dayOfWeek !== 0, openTime: dayOfWeek ? '08:00' : null, closeTime: dayOfWeek ? '20:00' : null,
}))
// Thứ Tư 30/12/2026, 23:30 giờ Việt Nam.
const now = Date.parse('2026-12-30T23:30:00+07:00')

describe('visitDays', () => {
  test('bắt đầu từ ngày hôm sau theo giờ Việt Nam và dừng ở ngày thứ 30', () => {
    const days = visitDays({ weeklySchedule }, now)
    expect(days[0]).toMatchObject({ date: '2026-12-31', label: 'Thứ 5, 31/12/2026' })
    expect(days.at(-1).date).toBe('2027-01-29')
  })

  test('giờ cách nhau 30 phút, giờ cuối cách giờ đóng cửa 2 giờ', () => {
    const { times } = visitDays({ weeklySchedule }, now)[0]
    expect(times.slice(0, 2)).toEqual(['08:00', '08:30'])
    expect(times.at(-1)).toBe('18:00')
    expect(visitDays({ weeklySchedule, visitMinutes: 90 }, now)[0].times.at(-1)).toBe('18:30')
  })

  test('ngày mở cửa ngắn hơn một buổi hẹn thì không đưa ra', () => {
    const short = weeklySchedule.map((day) => (day.isOpen ? { ...day, closeTime: '09:30' } : day))
    expect(visitDays({ weeklySchedule: short }, now)).toEqual([])
  })

  test('ngày trả kết quả khi kiểm tra thêm: từ ngày mai tới 14 ngày, bỏ Chủ nhật', () => {
    const dates = resultDays({ weeklySchedule }, now).map(({ date }) => date)
    expect([dates[0], dates.at(-1), dates.length]).toEqual(['2026-12-31', '2027-01-13', 12])
    expect(resultDays(undefined, now)).toEqual([])
  })

  test.each(['2027-01-01', '2027-01-01T00:00:00.000Z', '2026-12-31T17:00:00.000Z'])('bỏ ngày nghỉ lưu dạng %s và Chủ nhật', (holiday) => {
    const dates = visitDays({ weeklySchedule, holidays: [holiday] }, now).map(({ date }) => date)
    expect(dates.slice(0, 3)).toEqual(['2026-12-31', '2027-01-02', '2027-01-04'])
  })

  test('không có lịch thì không có ngày nào', () => {
    expect(visitDays(undefined, now)).toEqual([])
  })
})

test('thời điểm gửi đi và hiển thị đều theo giờ Việt Nam', () => {
  const value = toVisitAt('2026-12-31', '08:30')
  expect(new Date(value).toISOString()).toBe('2026-12-31T01:30:00.000Z')
  expect(formatDate('2027-01-05T16:59:59.999Z')).toBe('05/01/2027')
  expect(formatVisit(value)).toMatch(/08:30/)
  expect(formatVisit(value)).toMatch(/31\/12\/2026/)
})

test.each([
  ['2026-12-30T23:59:00+07:00', false, false], ['2026-12-31T00:00:00+07:00', true, false],
  ['2026-12-31T08:30:00+07:00', true, false], ['2026-12-31T08:30:01+07:00', true, true],
])('lúc %s: ghi khách đến %s, ghi không đến %s', (time, arrive, miss) => {
  expect(visitWindow({ scheduledAt: toVisitAt('2026-12-31', '08:30') }, Date.parse(time))).toEqual({ arrive, miss })
})

test('hôm nay tính theo giờ Việt Nam', () => expect(vietnamDate(Date.parse('2026-12-30T17:30:00.000Z'))).toBe('2026-12-31'))

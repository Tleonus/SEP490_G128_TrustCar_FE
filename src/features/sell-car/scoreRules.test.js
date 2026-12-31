import { describe, expect, test } from 'vitest'
import { byConcern, isConcern, isScored, levelOf, needsReason, scoreText, summarize, verdictOf } from './scoreRules'

const visit = { id: 'visit', score: null, result: 'NEEDS_VISIT' }
const items = [{ id: 'a', score: 8 }, { id: 'b', score: 7 }, visit, { id: 'c', score: 4 }]

describe('điểm từng bộ phận', () => {
  test('trung bình bỏ qua bộ phận cần xem trực tiếp, làm tròn một chữ số', () => {
    expect(summarize(items)).toEqual({ average: 6.3, scored: 3, needsVisit: 1, total: 4 })
    expect(summarize([visit]).average).toBeNull()
    expect(scoreText(6.3)).toBe('6,3')
    expect(scoreText(8)).toBe('8')
  })

  test.each([[10, 'Rất tốt'], [9, 'Rất tốt'], [8.9, 'Tốt'], [7, 'Tốt'], [6, 'Trung bình'], [5, 'Trung bình'], [4.9, 'Kém'], [1, 'Kém']])(
    '%s điểm là %s', (score, label) => expect(levelOf(score).label).toBe(label),
  )

  test('dưới 5 điểm cần lý do, kết quả cũ không có điểm thì chưa tính là đã chấm', () => {
    expect([1, 4, 5].map((score) => needsReason({ score }))).toEqual([true, true, false])
    expect([{ score: 5 }, visit, { score: null, result: 'PASS' }, {}].map(isScored)).toEqual([true, true, false, false])
  })

  test('bộ phận cần chú ý lên đầu, còn lại giữ thứ tự', () => {
    expect(byConcern(items).map(({ id }) => id)).toEqual(['c', 'visit', 'a', 'b'])
    expect(items.filter(isConcern).map(({ id }) => id)).toEqual(['visit', 'c'])
    expect(isConcern({ score: null, result: 'FAIL' })).toBe(true)
  })

  test('câu chữ cho điểm, cần xem trực tiếp và kết quả cũ', () => {
    expect(verdictOf({ score: 7, result: 'PASS' })).toEqual({ label: '7/10 · Tốt', tone: 'pass' })
    expect(verdictOf(visit).label).toBe('Cần xem trực tiếp')
    expect(verdictOf({ result: 'PASS' }).label).toBe('Đạt')
    expect(verdictOf().label).toBe('Chưa có kết quả')
  })
})

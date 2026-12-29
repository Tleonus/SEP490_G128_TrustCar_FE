import { describe, expect, test } from 'vitest'
import { countReviewed, findItemErrors, newStaffItemId, reviewChecklist } from './photoReviewRules'

const photos = [{ id: 'photo_front', label: 'Đầu xe' }, { id: 'photo_rear', label: 'Đuôi xe' }]

describe('mục chấm ở lần 1', () => {
  test('bản nháp cũ có đủ mục ảnh, giữ tiêu chí đã chấm và bỏ tiêu chí chưa chấm', () => {
    const saved = [{ id: 'G2_FLOOD', label: 'Ngập nước', result: 'PASS' }, { id: 'G1_BODY_FRAME', label: 'Khung gầm', result: null }]
    expect(reviewChecklist(photos, saved)).toEqual([
      { id: 'photo_front', label: 'Đầu xe', result: null, note: '' }, { id: 'photo_rear', label: 'Đuôi xe', result: null, note: '' },
      { id: 'G2_FLOOD', label: 'Ngập nước', result: 'PASS', note: '' },
    ])
  })

  test('giữ kết quả, ghi chú đã lưu và mục tự thêm chưa chấm', () => {
    const own = { id: newStaffItemId(), label: 'Lốp', result: null, note: '' }
    const rear = { id: 'photo_rear', label: 'Tên cũ', result: 'FAIL', note: 'Lệch màu' }
    expect(reviewChecklist(photos, [own, rear]).slice(1)).toEqual([{ ...rear, label: 'Đuôi xe' }, own])
  })

  test('hồ sơ không có ảnh giữ nguyên danh sách đã lưu', () => {
    const saved = [{ id: 'ENGINE', label: 'Động cơ', result: null, note: null }]
    expect(reviewChecklist([], saved)).toEqual([{ ...saved[0], note: '' }])
    expect(reviewChecklist()).toEqual([])
  })

  test('đếm mục đã chấm và chỉ ra mục cần sửa', () => {
    const items = [
      { id: 'a', result: 'PASS', note: '' }, { id: 'b', result: null, note: '' }, { id: 'c', result: 'FAIL', note: ' ' },
      { id: 'd', result: 'FAIL', note: 'Móp' }, { id: 'e', result: 'NEEDS_VISIT', note: '' },
    ]
    expect(countReviewed(items)).toBe(4)
    expect(findItemErrors(items)).toEqual({ b: 'Chọn kết quả cho mục này.', c: 'Ghi rõ vì sao không đạt.' })
  })
})

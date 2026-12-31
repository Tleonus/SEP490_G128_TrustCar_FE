import { describe, expect, test } from 'vitest'
import { countReviewed, findItemErrors, newStaffItemId, reviewChecklist } from './photoReviewRules'

const photos = [{ id: 'photo_front', label: 'Đầu xe' }, { id: 'photo_rear', label: 'Đuôi xe' }]

describe('mục chấm ở lần 1', () => {
  test('bản nháp cũ có đủ mục ảnh, giữ tiêu chí có điểm hoặc ghi chú và bỏ tiêu chí trống', () => {
    const saved = [{ id: 'G2_FLOOD', label: 'Ngập nước', score: 8, result: 'PASS' }, { id: 'G1_BODY_FRAME', label: 'Khung gầm', result: null }]
    expect(reviewChecklist(photos, saved)).toEqual([
      { id: 'photo_front', label: 'Đầu xe', score: null, result: null, note: '' }, { id: 'photo_rear', label: 'Đuôi xe', score: null, result: null, note: '' },
      { id: 'G2_FLOOD', label: 'Ngập nước', score: 8, result: null, note: '' },
    ])
  })

  test('giữ kết quả, ghi chú đã lưu và mục tự thêm chưa chấm', () => {
    const own = { id: newStaffItemId(), label: 'Lốp', score: null, result: null, note: '' }
    const rear = { id: 'photo_rear', label: 'Tên cũ', score: 4, result: 'FAIL', note: 'Lệch màu' }
    expect(reviewChecklist(photos, [own, rear]).slice(1)).toEqual([{ ...rear, label: 'Đuôi xe', result: null }, own])
  })

  test('hồ sơ không có ảnh giữ nguyên danh sách đã lưu', () => {
    const saved = [{ id: 'ENGINE', label: 'Động cơ', score: null, result: null, note: null }]
    expect(reviewChecklist([], saved)).toEqual([{ ...saved[0], note: '' }])
    expect(reviewChecklist()).toEqual([])
  })

  test('đếm mục đã chấm và chỉ ra mục cần sửa', () => {
    const items = [
      { id: 'a', score: 5, note: '' }, { id: 'b', score: null, result: 'PASS', note: '' }, { id: 'c', score: 4, note: ' ' },
      { id: 'd', score: 1, note: 'Móp' }, { id: 'e', result: 'NEEDS_VISIT', note: '' },
    ]
    expect(countReviewed(items)).toBe(4)
    expect(findItemErrors(items)).toEqual({ b: expect.stringContaining('Chọn điểm'), c: expect.stringContaining('Dưới 5 điểm') })
  })
})

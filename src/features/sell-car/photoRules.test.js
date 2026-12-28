import { describe, expect, test } from 'vitest'
import {
  canRetryPhoto, fitWithin, groupPhotos, missingPhotoIds, photoErrorText, photoFailure, photoProgress, photosRequiredBy, roomFor, sendingTo,
} from './photoRules'

const photo = (id, required, maxCount = 2) => ({ id, type: 'IMAGE', required, config: { minCount: required ? 1 : 0, maxCount } })
const fields = [
  { id: 'make', type: 'TEXT', required: true },
  ...Array.from({ length: 10 }, (_, index) => photo(`r${index + 1}`, true)), photo('extra', false, 5),
]
const withPhotos = (count) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`r${index + 1}`, ['x']]))
const failure = (code, errors) => ({ response: { status: 422, data: { code, errors } } })

test('ảnh đang gửi thì chưa bỏ được mục, ảnh lỗi thì bỏ được', () => {
  expect(sendingTo([{ fieldId: 'photo_other_1', status: 'sending' }], 'photo_other_1')).toBe(true)
  expect(sendingTo([{ fieldId: 'photo_other_1', status: 'failed' }], 'photo_other_1')).toBe(false)
  expect(sendingTo([{ fieldId: 'photo_front', status: 'waiting' }], 'photo_other_1')).toBe(false)
})

describe('tiến độ và mục thiếu', () => {
  test('đếm theo mục đã có ảnh, không theo số ảnh hoặc ảnh tự chọn', () => {
    expect(photoProgress(fields, { ...withPhotos(6), r1: ['a', 'b'], extra: ['c'] })).toEqual({ done: 6, total: 10, text: 'Đã có 6/10 ảnh bắt buộc' })
    expect(photoProgress(fields, {}).done).toBe(0)
    expect(photoProgress(fields, withPhotos(10)).done).toBe(10)
  })

  test('chỉ báo mục ảnh bắt buộc, đúng thứ tự trong phiếu', () => {
    expect(missingPhotoIds(fields, { ...withPhotos(10), r7: [], r3: null })).toEqual(['r3', 'r7'])
    expect(missingPhotoIds(fields, withPhotos(10))).toEqual([])
    expect(missingPhotoIds(undefined, {})).toEqual([])
  })

  test('chỗ còn lại tính cả ảnh đang tải', () => {
    expect(roomFor(fields.at(-1), { extra: ['a', 'b'] }, 2)).toBe(1)
    expect(roomFor(fields[1], { r1: ['a', 'b'] }, 1)).toBe(0)
  })
})

test.each([
  [[4000, 3000], [2560, 1920]], [[3000, 4000], [1920, 2560]], [[2560, 100], [2560, 100]], [[800, 600], [800, 600]], [[10000, 1], [2560, 1]],
])('thu ảnh %j còn %j', ([width, height], [toWidth, toHeight]) => {
  expect(fitWithin(width, height)).toEqual({ width: toWidth, height: toHeight })
})

describe('lỗi ảnh', () => {
  test('nói đúng lý do và chỉ cho thử lại khi có ích', () => {
    expect(photoErrorText(photoFailure('PHOTO_UNREADABLE'))).toContain('không mở được ảnh')
    expect(photoErrorText(failure('ASSESSMENT_EVIDENCE_LIMIT'))).toContain('đủ số ảnh')
    expect(photoErrorText({ code: 'ERR_NETWORK' })).toContain('Mất kết nối')
    expect(photoErrorText({ code: 'ERR_BAD_RESPONSE', response: { status: 500, data: {} } })).toContain('chưa thể xử lý ảnh')
    expect(canRetryPhoto({ code: 'ERR_NETWORK' })).toBe(true)
    expect(canRetryPhoto(photoFailure('PHOTO_TYPE'))).toBe(false)
    expect(canRetryPhoto(failure('VALIDATION_ERROR'))).toBe(false)
  })

  test('đọc mục thiếu từ backend', () => {
    expect(photosRequiredBy(failure('ASSESSMENT_PHOTOS_REQUIRED', [{ field: 'r2' }]))).toEqual(['r2'])
    expect(photosRequiredBy(failure('OTHER'))).toBeNull()
    expect(photosRequiredBy(new Error())).toBeNull()
  })
})

test('gom ảnh theo mục cho nhân viên', () => {
  const evidence = [{ id: 1, fieldId: 'a', label: 'Đầu xe' }, { id: 2, fieldId: 'b', label: 'Đuôi xe' }, { id: 3, fieldId: 'a', label: 'Đầu xe' }]
  expect(groupPhotos(evidence).map(({ label, photos }) => [label, photos.map(({ id }) => id)])).toEqual([['Đầu xe', [1, 3]], ['Đuôi xe', [2]]])
})

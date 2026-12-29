import { describe, expect, test } from 'vitest'
import {
  choiceLabel, findOfferErrors, hasUnsavedInspection, initialInspection, inspectionCommand, inspectionProgress, lowerThanDeclared, offerCommand,
  photoRoom, photosOfItem,
} from './inspectionRules'

const items = [{ id: 'engine', label: 'Động cơ', firstResult: 'PASS' }, { id: 'brake', label: 'Phanh', firstResult: null }]
const empty = { items: items.map(({ id }) => ({ id, result: null, note: null })), mileage: null, priceVnd: null, conclusion: null, note: null }
const complete = {
  mileage: 0, priceVnd: 520000000, conclusion: 'PASS', note: ' tốt ',
  items: [{ id: 'engine', result: 'PASS', note: '' }, { id: 'brake', result: 'FAIL', note: 'Mòn má phanh' }],
}

describe('nội dung thẩm định lần 2', () => {
  test('mở lại bản nháp, mục mới thì để trống', () => {
    expect(initialInspection({ inspection: { items, draft: { ...empty, mileage: 10, items: [{ id: 'brake', result: 'FAIL', note: 'x' }] } } })).toEqual({
      mileage: 10, priceVnd: null, conclusion: null, note: '',
      items: [{ id: 'engine', result: null, note: '' }, { id: 'brake', result: 'FAIL', note: 'x' }],
    })
  })

  test('gửi đi thì bỏ khoảng trắng, giá mua không kèm kết luận', () => {
    expect(inspectionCommand(complete, 4)).toMatchObject({ version: 4, conclusion: 'PASS', note: 'tốt', items: [{ note: null }, { note: 'Mòn má phanh' }] })
    expect(offerCommand(complete, 4)).not.toHaveProperty('conclusion')
  })

  test('chỉ báo chưa lưu khi khác bản nháp', () => {
    const request = { inspection: { items, draft: empty } }
    const input = initialInspection(request)
    expect(hasUnsavedInspection(input, request)).toBe(false)
    expect(hasUnsavedInspection({ ...input, note: '  ' }, request)).toBe(false)
    expect(hasUnsavedInspection({ ...input, mileage: 5 }, request)).toBe(true)
  })
})

describe('chặn gửi giá mua', () => {
  test('đủ thông tin thì gửi được', () => expect(findOfferErrors(complete)).toBeNull())

  test.each([
    [{ mileage: null }, 'inspection-mileage'], [{ mileage: 1.5 }, 'inspection-mileage'], [{ mileage: -1 }, 'inspection-mileage'],
    [{ priceVnd: null }, 'inspection-priceVnd'], [{ priceVnd: 0 }, 'inspection-priceVnd'],
    [{ priceVnd: 520 }, 'inspection-priceVnd'], [{ mileage: 3000000 }, 'inspection-mileage'],
    [{ items: [complete.items[0], { id: 'brake', result: null, note: '' }] }, 'inspection-item-brake'],
    [{ items: [complete.items[0], { id: 'brake', result: 'FAIL', note: ' ' }], priceVnd: null }, 'inspection-item-brake'],
  ])('%j thì đưa tới %s', (change, first) => {
    expect(findOfferErrors({ ...complete, ...change }).first).toBe(first)
  })

  test('nêu mọi mục còn thiếu, không chỉ mục đầu', () => {
    const errors = findOfferErrors({ ...complete, items: complete.items.map((item) => ({ ...item, result: null })) })
    expect(Object.keys(errors.items)).toEqual(['engine', 'brake'])
  })
})

test.each([[30000, 42000, true], [42000, 42000, false], [50000, 42000, false], [null, 42000, false], [30000, null, false], [30000, undefined, false]])(
  'nhập %j, khách khai %j: cảnh báo %s', (mileage, declared, warned) => expect(lowerThanDeclared(mileage, declared)).toBe(warned),
)

test('tiến độ, ảnh từng mục và chỗ còn lại', () => {
  expect(inspectionProgress([{ result: 'PASS' }, { result: null }])).toBe('Đã có kết quả 1/2 mục')
  const photos = [{ id: '1', itemId: 'engine' }, { id: '2', itemId: 'brake' }]
  expect(photosOfItem(photos, 'brake')).toEqual([photos[1]])
  expect(photoRoom(photos, [{ itemId: 'engine' }], 'engine')).toBe(1)
  expect(photoRoom(Array.from({ length: 59 }, (_, index) => ({ itemId: `i${index}` })), [], 'new')).toBe(1)
  expect(photoRoom(Array.from({ length: 60 }, (_, index) => ({ itemId: `i${index}` })), [], 'new')).toBe(0)
  expect(choiceLabel('CONSIGN')).toContain('ký gửi')
})

import { describe, expect, test } from 'vitest'
import {
  carWasReceived, contractDifference, findHandoverErrors, findMissingFile, findShapeErrors, HANDOVER_FIELDS, handoverActions, handoverContent, handoverText,
  hasUnsavedHandover, initialHandover, PAGE_ITEM, PHOTO_ITEMS, receivedParts, roomFor, staffErrorText, toLocalInput,
} from './handoverRules'

const now = Date.parse('2026-12-30T03:00:00.000Z')
const content = {
  receivedAt: '2026-12-30T02:30:00.000Z', plate: '30A-000.01', vin: 'TESTVN00000000001', engineNumber: 'TESTENGINE01', mileage: 42100, keyCount: 2, fuel: 'HALF',
  registrationPaper: 'ORIGINAL', inspectionPaper: 'COPY', insurancePaper: 'NONE', condition: 'Xước nhẹ cản trước', accessories: null,
}
const requestWith = (draft) => ({ handover: { draft } })
const input = initialHandover(requestWith(content))
const user = (id, ...roleNames) => ({ _id: id, roleNames })
const only = (actions) => Object.keys(actions).filter((name) => actions[name])

describe('nội dung', () => {
  test('mở bản nháp rồi gửi lại thì không đổi', () => {
    expect(handoverContent(input)).toEqual(content)
    expect(hasUnsavedHandover(input, requestWith(content))).toBe(false)
    expect(hasUnsavedHandover({ ...input, keyCount: 1 }, requestWith(content))).toBe(true)
    expect(hasUnsavedHandover(initialHandover(requestWith({})), requestWith({}))).toBe(false)
  })

  test('sửa số đọc trên xe giống backend', () => {
    expect(handoverContent({ ...input, plate: ' 30a  000.01 ', condition: ' Tốt\n' })).toMatchObject({ plate: '30A 000.01', condition: 'Tốt' })
  })

  test('giờ luôn theo Việt Nam', () => {
    expect(toLocalInput(content.receivedAt)).toBe('2026-12-30T09:30')
    expect(receivedParts('2026-12-30T17:30:00.000Z')).toEqual({ date: '31/12/2026', time: '00:30' })
  })

  test('phiếu trống báo mọi ô bắt buộc và đưa tới ô đầu tiên', () => {
    const errors = findHandoverErrors(initialHandover(requestWith({})), { now })
    const required = HANDOVER_FIELDS.filter(({ optional }) => !optional).map(({ name }) => name)
    expect(Object.keys(errors).sort()).toEqual([...required, 'first'].sort())
    expect(errors.first).toBe('handover-receivedAt')
  })

  test.each([
    [{ receivedAt: '2026-12-30T10:01' }, 'receivedAt'], [{ receivedAt: '2026-12-28T23:59' }, 'receivedAt'], [{ mileage: 2000001 }, 'mileage'],
    [{ mileage: null }, 'mileage'], [{ vin: ' ' }, 'vin'], [{ vin: '123' }, 'vin'], [{ plate: 'ABC' }, 'plate'], [{ engineNumber: '.' }, 'engineNumber'], [{ fuel: null }, 'fuel'],
  ])('%j sai ở ô %s', (change, name) => {
    expect(Object.keys(findHandoverErrors({ ...input, ...change }, { now, signedOn: '2026-12-29' }))).toEqual([name, 'first'])
  })

  test('đủ thì in và gửi được', () => expect(findHandoverErrors(input, { now, signedOn: '2026-12-30' })).toBeNull())

  test('nhận số lạ khi trùng hợp đồng đã ký', () => {
    const comparison = [{ field: 'vin', contract: 'SK-123' }, { field: 'plate', contract: '30A-000.01' }, { field: 'engineNumber', contract: 'TESTENGINE01' }]
    expect(findHandoverErrors({ ...input, vin: 'sk 123' }, { now, comparison })).toBeNull()
    expect(findHandoverErrors({ ...input, vin: 'SK-124' }, { now, comparison }).first).toBe('handover-vin')
    expect(findShapeErrors({ ...input, vin: '', plate: '' }, comparison)).toEqual({})
  })

  test('chữ hiện ra đọc được', () => {
    expect(['registrationPaper', 'fuel', 'accessories', 'mileage', 'receivedAt'].map((name) => handoverText(name, content[name])))
      .toEqual(['Bản gốc', '1/2', 'Không có', '42.100 km', '09:30, 30/12/2026'])
    expect(handoverText('mileage', 0)).toBe('0 km')
  })
})

describe('so với hợp đồng', () => {
  const comparison = [{ field: 'plate', contract: '30A-000.01' }, { field: 'mileage', contract: 42000 }]
  test.each([
    ['plate', '30a 00001', null], ['plate', '30A-000.02', 'MISMATCH'], ['plate', '', null], ['mileage', 41999, 'LOWER'], ['mileage', 50000, null],
    ['mileage', 0, 'LOWER'], ['mileage', null, null], ['vin', 'X', null],
  ])('%s = %j: %s', (name, value, expected) => expect(contractDifference(name, value, comparison)).toBe(expected))
})

describe('ảnh', () => {
  const photos = PHOTO_ITEMS.filter(({ optional }) => !optional).map(({ id }) => ({ id: `p-${id}`, itemId: id }))
  test('đưa tới mục đầu tiên còn thiếu, rồi mới tới bản ký', () => {
    expect(findMissingFile({ photos: photos.filter(({ itemId }) => !['LEFT', 'KEYS'].includes(itemId)), pages: [] }))
      .toEqual({ id: 'handover-photo-LEFT', text: 'Còn thiếu ảnh: bên trái, chìa khóa.' })
    expect(findMissingFile({ photos, pages: [] }).id).toBe('handover-photo-SIGNED_PAGES')
    expect(findMissingFile({ photos, pages: [{ id: 'x' }] })).toBeNull()
  })

  test('tính cả ảnh đang gửi vào số tối đa', () => {
    expect(roomFor(PHOTO_ITEMS[0], photos, [{ itemId: 'FRONT' }, { itemId: 'REAR' }])).toBe(1)
    expect(roomFor(PAGE_ITEM, [], Array(6).fill({ itemId: PAGE_ITEM.id }))).toBe(0)
  })
})

describe('nút theo vai trò', () => {
  const statuses = ['CONTRACT_SIGNED', 'AWAITING_HANDOVER', 'HANDOVER_REVIEW', 'CONSIGNMENT_ACTIVE']
  const handover = { draft: {}, versions: [{ submittedBy: { id: 'd1' } }], comparison: [{ result: 'MATCH' }] }
  const byStatus = (account, request) => statuses.map((status) => only(handoverActions({ status, handoverHandler: { id: 'd1' }, handover, ...request }, account)))

  test('người nhận xe', () => {
    expect(byStatus(user('d1', 'DELIVERY_STAFF'))).toEqual([['show'], ['show', 'edit'], ['show', 'print'], ['show', 'print']])
  })

  test('quản lý', () => {
    expect(byStatus(user('m1', 'MANAGER'))).toEqual([
      ['show'], ['show', 'reassign', 'edit'], ['show', 'reassign', 'print', 'decide', 'approve'], ['show', 'print'],
    ])
  })

  test('bán hàng chỉ xem', () => expect(byStatus(user('s1', 'SALES_STAFF')).flat()).toEqual(Array(4).fill('show')))
  test('giao nhận khác không thấy biên bản nên không sửa được', () => {
    expect(byStatus(user('d2', 'DELIVERY_STAFF'), { handover: null }).flat()).toEqual(Array(4).fill('show'))
  })

  test('chưa ai nhận thì giao nhận và quản lý nhận được', () => {
    const free = { handoverHandler: null, handover: null }
    expect(byStatus(user('d2', 'DELIVERY_STAFF'), free)).toEqual([[], ['show', 'claim'], [], []])
    expect(byStatus(user('m1', 'MANAGER'), free)[1]).toEqual(['show', 'claim', 'reassign'])
    expect(byStatus(user('s1', 'SALES_STAFF'), free)[1]).toEqual(['show'])
  })

  test('khóa duyệt khi khác hợp đồng hoặc tự gửi', () => {
    const review = (change) => handoverActions({ status: 'HANDOVER_REVIEW', handoverHandler: { id: 'd1' }, handover: { ...handover, ...change } }, user('m1', 'MANAGER'))
    expect(review({ comparison: [{ result: 'MISMATCH' }] })).toMatchObject({ decide: true, mismatch: true, approve: false })
    expect(review({ versions: [{ submittedBy: { id: 'm1' } }] })).toMatchObject({ ownRecord: true, approve: false })
    expect(review({ comparison: [{ result: 'LOWER' }] }).approve).toBe(true)
  })
})

test('nhắc xe đã ở showroom', () => {
  expect(carWasReceived({ handover: null })).toBe(false)
  expect(carWasReceived({ handover: { draft: { receivedAt: null }, versions: [] } })).toBe(false)
  expect(carWasReceived({ handover: { draft: { receivedAt: content.receivedAt }, versions: [] } })).toBe(true)
})

test('nêu tên mục backend báo sai', () => {
  const failure = (code, errors) => ({ response: { status: 422, data: { code, errors } } })
  expect(staffErrorText(failure('VALIDATION_ERROR', ['keyCount']))).toBe('Cần kiểm tra lại: Số chìa khóa.')
  expect(staffErrorText(failure('VALIDATION_ERROR', ['feeVnd']))).toContain('Cần kiểm tra lại')
  expect(staffErrorText(failure('VALIDATION_ERROR', ['priceVnd']))).toBe('Cần kiểm tra lại: Giá mua.')
  expect(staffErrorText(failure('VALIDATION_ERROR', ['signedOn', 'receivedOn']))).toBe('Cần kiểm tra lại: Ngày ký, Ngày nhận tiền.')
  expect(staffErrorText(failure('HANDOVER_PHOTOS_REQUIRED', ['KEYS', 'SIGNED_PAGES']))).toBe('Còn thiếu ảnh: chìa khóa, bản ký.')
  expect(staffErrorText(failure('HANDOVER_MISMATCH', ['vin']))).toBe('Biên bản khác hợp đồng ở: Số khung.')
})

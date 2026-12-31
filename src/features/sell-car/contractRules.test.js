import { describe, expect, test } from 'vitest'
import {
  activePayment, changeTerms, contractActions, contractChanges, contractCommand, contractErrorText, findContractErrors,
  findPaymentErrors, findSignatureError, formatDay, hasUnsavedContract, initialContract, TERM_FIELDS,
} from './contractRules'

const terms = {
  ownerName: 'Khách Một', ownerPhone: '0900000001', make: 'Mazda', model: 'CX-5', variant: '', year: 2021, color: 'Trắng', mileage: 42000,
  plate: '30A-000.01', vin: 'TESTVN00000000001', engineNumber: 'TESTENGINE01', location: 'AT_SHOWROOM', minPriceVnd: 420000000, feeVnd: 15000000,
  payableVnd: 7000000, durationDays: 90, extraTerms: '',
}
const user = (id, ...roleNames) => ({ _id: id, roleNames })
const only = (actions) => Object.keys(actions).filter((name) => actions[name])

describe('điều khoản', () => {
  test('đủ thông tin thì gửi được', () => expect(findContractErrors(terms)).toBeNull())

  test('phiếu trống báo mọi ô bắt buộc và đưa tới ô đầu tiên', () => {
    const errors = findContractErrors(initialContract({ contract: { draft: {} } }))
    const required = TERM_FIELDS.filter(({ optional }) => !optional).map(({ name }) => name)
    expect(Object.keys(errors).sort()).toEqual([...required, 'first'].sort())
    expect(errors.first).toBe('contract-ownerName')
  })

  test.each([
    [{ ownerPhone: '123' }, 'ownerPhone'], [{ plate: ' ' }, 'plate'], [{ durationDays: 366 }, 'durationDays'], [{ feeVnd: 420000000 }, 'feeVnd'],
    [{ plate: 'ABC' }, 'plate'], [{ vin: '123' }, 'vin'], [{ engineNumber: '.' }, 'engineNumber'], [{ ownerName: '123' }, 'ownerName'],
    [{ year: 1979 }, 'year'], [{ year: 2100 }, 'year'], [{ mileage: 2000001 }, 'mileage'], [{ minPriceVnd: 100000000001 }, 'minPriceVnd'],
    [{ payableVnd: 4999999 }, 'payableVnd'], [{ payableVnd: 10000001 }, 'payableVnd'], [{ feeVnd: 6000000 }, 'payableVnd'], [{ location: null }, 'location'],
  ])('%j sai ở ô %s', (change, name) => {
    const errors = findContractErrors({ ...terms, ...change })
    expect(Object.keys(errors)).toEqual([name, 'first'])
  })

  test('khách giữ xe thì khoản phải nộp luôn bằng phí', () => {
    const kept = changeTerms(terms, { location: 'WITH_CUSTOMER' })
    expect(kept.payableVnd).toBe(15000000)
    expect(findContractErrors(kept)).toBeNull()
    expect(changeTerms(kept, { feeVnd: 20000000 }).payableVnd).toBe(20000000)
    expect(Object.keys(findContractErrors(changeTerms(kept, { feeVnd: null })))).toEqual(['feeVnd', 'first'])
    expect(changeTerms(kept, { location: 'AT_SHOWROOM' }).payableVnd).toBeNull()
  })

  test('lệnh gửi đi bỏ khoảng trắng và biết khi nào chưa lưu', () => {
    expect(contractCommand({ ...terms, plate: ' 30A ' }, 3)).toMatchObject({ version: 3, terms: { plate: '30A', variant: null, extraTerms: null } })
    expect(contractCommand({ ...terms, plate: 'a  1', ownerPhone: '+84 900-000-001' }).terms).toMatchObject({ plate: 'A 1', ownerPhone: '0900000001' })
    const request = { contract: { draft: contractCommand(terms).terms } }
    expect(hasUnsavedContract(initialContract(request), request)).toBe(false)
    expect(hasUnsavedContract({ ...terms, color: 'Đỏ' }, request)).toBe(true)
  })

  test('nêu đúng phần thay đổi của phiên bản mới', () => {
    expect(contractChanges([{ terms }])).toEqual([])
    const changes = contractChanges([{ terms: {} }, { terms }, { terms: { ...terms, location: 'WITH_CUSTOMER', durationDays: 60 } }])
    expect(changes).toEqual([
      { name: 'location', label: 'Nơi để xe', before: 'Để tại showroom', after: 'Khách giữ xe' },
      { name: 'durationDays', label: 'Thời hạn', before: '90 ngày', after: '60 ngày' },
    ])
  })
})

describe('nút theo vai trò', () => {
  const statuses = ['CONSIGNMENT_REQUESTED', 'CONTRACT_REVIEW', 'CONTRACT_APPROVED', 'CONTRACT_SIGNED', 'AWAITING_HANDOVER', 'HANDOVER_REVIEW', 'CONSIGNMENT_ACTIVE', 'RETURNED']
  const contract = { versions: [{ submittedBy: { id: 's1' } }], payments: [] }
  const byStatus = (account) => statuses.map((status) => only(contractActions({ status, contractHandler: { id: 's1' }, contract }, account)))

  test('người phụ trách', () => {
    expect(byStatus(user('s1', 'SALES_STAFF'))).toEqual([
      ['show', 'read', 'edit', 'stop'], ['show', 'read', 'stop'], ['show', 'read', 'print', 'reopen', 'sign', 'stop'], ['show', 'read', 'print', 'pay'],
      ['show', 'read', 'print'], ['show', 'read', 'print'], ['show', 'read', 'print'], ['show', 'read'],
    ])
  })

  test('quản lý', () => {
    expect(byStatus(user('m1', 'MANAGER'))).toEqual([
      ['show', 'read', 'reassign', 'edit', 'stop'], ['show', 'read', 'reassign', 'decide', 'approve', 'stop'],
      ['show', 'read', 'reassign', 'print', 'reopen', 'sign', 'stop'], ['show', 'read', 'reassign', 'print', 'pay', 'stop'],
      ['show', 'read', 'reassign', 'print', 'voidPayment'], ['show', 'read', 'reassign', 'print'], ['show', 'read', 'reassign', 'print', 'voidPayment'], ['show', 'read'],
    ])
  })

  test.each([user('s2', 'SALES_STAFF'), user('i1', 'INSPECTOR_STAFF')])('người khác chỉ thấy có hợp đồng', (account) => {
    expect(byStatus(account).every((names) => names.join() === 'show')).toBe(true)
  })

  test('chưa ai nhận thì bán hàng nhận được, kiểm định không', () => {
    const request = { status: 'CONSIGNMENT_REQUESTED', contractHandler: null, contract: null }
    expect(only(contractActions(request, user('s2', 'SALES_STAFF')))).toEqual(['show', 'claim'])
    expect(only(contractActions(request, user('m1', 'MANAGER')))).toEqual(['show', 'claim', 'reassign', 'stop'])
    expect(only(contractActions(request, user('i1', 'INSPECTOR_STAFF')))).toEqual(['show'])
    expect(only(contractActions({ status: 'QUOTED' }, user('m1', 'MANAGER')))).toEqual([])
  })

  test('quản lý không tự duyệt bản mình gửi', () => {
    const request = { status: 'CONTRACT_REVIEW', contractHandler: { id: 's1' }, contract: { versions: [{ submittedBy: { id: 'm1' } }] } }
    expect(contractActions(request, user('m1', 'MANAGER'))).toMatchObject({ decide: true, approve: false })
  })
})

describe('ký và nộp tiền', () => {
  const today = '2026-12-30'
  test.each([[{ pages: 0, signedOn: today }, true], [{ pages: 1, signedOn: '' }, true], [{ pages: 1, signedOn: '2026-12-31' }, true], [{ pages: 1, signedOn: '2026-12-28' }, true], [{ pages: 1, signedOn: today }, false]])(
    '%j có lỗi: %s', (input, wrong) => expect(Boolean(findSignatureError({ ...input, today, from: '2026-12-29' }))).toBe(wrong),
  )

  test('chuyển khoản cần mã giao dịch, tiền mặt thì không', () => {
    const input = { method: 'TRANSFER', receivedOn: today, reference: ' ' }
    expect(Object.keys(findPaymentErrors(input, { today, signedOn: '2026-12-29' }))).toEqual(['reference'])
    expect(findPaymentErrors({ ...input, method: 'CASH' }, { today, signedOn: '2026-12-29' })).toBeNull()
    expect(Object.keys(findPaymentErrors({ method: null, receivedOn: '2026-12-31', reference: '' }, { today, signedOn: '2026-12-29' }))).toEqual(['method', 'receivedOn'])
    expect(findPaymentErrors({ ...input, method: 'CASH', receivedOn: '2026-12-28' }, { today, signedOn: '2026-12-29' }).receivedOn).toContain('29/12/2026')
  })

  test('khoản đã hủy không còn hiệu lực', () => {
    expect(activePayment({ contract: { payments: [{ id: 1, voidedAt: 'x' }, { id: 2, voidedAt: null }] } }).id).toBe(2)
    expect(activePayment({ contract: null })).toBeNull()
  })

  test('đọc được ngày và tên ô backend báo sai', () => {
    expect(formatDay('2026-12-30')).toBe('30/12/2026')
    const error = { response: { status: 422, data: { code: 'VALIDATION_ERROR', errors: ['plate', 'vin', 'other'] } } }
    expect(contractErrorText(error)).toBe('Cần kiểm tra lại: Biển số, Số khung.')
    expect(contractErrorText({ response: { status: 422, data: { code: 'PAYMENT_AMOUNT_MISMATCH' } } })).toContain('Số tiền')
  })
})

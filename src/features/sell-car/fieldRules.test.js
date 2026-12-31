import { expect, test } from 'vitest'
import { mileageError, ownerNameError, priceError, VEHICLE_ID_RULES, yearError } from './fieldRules'

/** Cùng bộ ví dụ với tests/sell-request-field-rules.test.js của backend. */
const examples = [
  ['biển số', VEHICLE_ID_RULES.plate, ['30A-123.45', '51g12345', '29LD-1234', '30 A 12345'], ['ABC', '!!!', '30A-12', '30A-123456', '30A-123', '3A-12345']],
  ['số khung', VEHICLE_ID_RULES.vin, ['RN2KF4H7AM0123456', 'rn2kf4h7am0123456'],
    ['123', 'RN2KF4H7AM012345', 'RN2KF4H7AM01234567', 'IN2KF4H7AM0123456', 'ON2KF4H7AM0123456', 'QN2KF4H7AM0123456']],
  ['số máy', VEHICLE_ID_RULES.engineNumber, ['PE-12345', '*1NZ 123*', 'G4F12'], ['.', 'ABCDE', 'A123', 'PE_12345']],
  ['tên chủ xe', ownerNameError, ['Nguyễn Văn A', 'Công ty 3T', 'Vũ'], ['123', '@@@', 'A1']],
  ['năm', (value) => yearError(value, 2026), [1980, 2021, 2026], [1979, 2027, 2100, null]],
  ['số km', mileageError, [0, 42000, 2000000], [2000001, 3000000, -1, null]],
  ['giá', (value) => priceError(value, 'giá mua'), [10000000, 100000000000], [9999999, 100000000001, 0, 1.5, null]],
]

test.each(examples.flatMap(([name, rule, good]) => good.map((value) => [name, value, rule])))('%s nhận %j', (_name, value, rule) => {
  expect(rule(value)).toBe('')
})

test.each(examples.flatMap(([name, rule, , bad]) => bad.map((value) => [name, value, rule])))('%s báo lỗi khi là %j', (_name, value, rule) => {
  expect(rule(value)).not.toBe('')
})

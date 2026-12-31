import { formatMileage, formatPrice } from '../../utils/format'

/**
 * Dạng và khoảng giá trị của các ô nhân viên nhập, cùng quy tắc với `domain/fieldRules.js` của backend.
 * Mỗi hàm trả câu báo lỗi, hoặc chuỗi rỗng khi đúng. Ô còn trống do nơi gọi báo.
 */
export const PRICE_LIMITS = Object.freeze({ min: 10000000, max: 100000000000 })
export const MAX_MILEAGE = 2000000
export const MIN_YEAR = 1980

const compact = (value) => value.toUpperCase().replace(/[\s.-]/g, '')
const trimmed = (value) => value.trim().replace(/\s+/g, ' ').toUpperCase()

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F99 */
export const VEHICLE_ID_RULES = Object.freeze({
  plate: (value) => (/^\d{2}[A-Z]{1,2}\d{4,5}$/.test(compact(value)) ? '' : 'Biển số chưa đúng dạng. Ví dụ: 30A-123.45.'),
  vin: (value) => (/^[A-HJ-NPR-Z0-9]{17}$/.test(trimmed(value)) ? '' : 'Số khung phải đủ 17 chữ và số, không có chữ I, O, Q. Ví dụ: RN2KF4H7AM0123456.'),
  engineNumber: (value) => (/^(?=.*\d)[A-Z0-9 *-]{5,30}$/.test(trimmed(value)) ? ''
    : 'Số máy gồm từ 5 chữ và số, có ít nhất một số. Ví dụ: PE-12345.'),
})

export const ownerNameError = (value) => ((value.match(/\p{L}/gu) ?? []).length >= 2 ? '' : 'Tên chủ xe phải có chữ. Ví dụ: Nguyễn Văn A.')

export function yearError(value, thisYear) {
  return Number.isSafeInteger(value) && value >= MIN_YEAR && value <= thisYear ? '' : `Nhập năm sản xuất từ ${MIN_YEAR} đến ${thisYear}.`
}

export function mileageError(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_MILEAGE ? '' : `Nhập số km từ 0 đến ${formatMileage(MAX_MILEAGE)}.`
}

/** `label` viết thường, ví dụ "giá mua". */
export function priceError(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) return `Nhập ${label}, là số nguyên lớn hơn 0.`
  if (value >= PRICE_LIMITS.min && value <= PRICE_LIMITS.max) return ''
  return `Nhập ${label} từ ${formatPrice(PRICE_LIMITS.min)} đến ${formatPrice(PRICE_LIMITS.max)}. Kiểm tra đã đủ số 0 chưa.`
}

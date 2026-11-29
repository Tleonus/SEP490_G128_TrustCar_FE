import { PAGE_SIZE, SORT_OPTIONS } from '../../utils/constants'
import { buildSearchParamsFromSmartQuery } from '../../utils/smartCarSearch'

const MULTI_FILTER_KEYS = ['make', 'model', 'bodyType', 'fuelType', 'transmission']
const NUMBER_FILTER_KEYS = ['minPrice', 'maxPrice', 'minYear', 'maxYear', 'maxMileage']
export const FILTER_KEYS = [...MULTI_FILTER_KEYS, 'color', ...NUMBER_FILTER_KEYS]

const LEGACY_KEYS = {
  make: 'brand',
  minPrice: 'priceMin',
  maxPrice: 'priceMax',
  minYear: 'yearMin',
  maxYear: 'yearMax',
  maxMileage: 'mileageMax',
}

export function splitFilterValues(value = '') {
  return [...new Set(value.split(',').map((part) => part.trim()).filter(Boolean))]
}

function cleanInteger(value) {
  const digits = value?.trim()
  return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits)) ? String(Number(digits)) : ''
}

export function readCatalogFilters(params) {
  const { params: smart } = buildSearchParamsFromSmartQuery(params.get('search') || '')
  return {
    ...Object.fromEntries(FILTER_KEYS.map((key) => {
      const legacy = LEGACY_KEYS[key]
      const value = params.get(key) || (legacy && params.get(legacy)) || smart[key] || smart[legacy] || ''
      if (MULTI_FILTER_KEYS.includes(key)) {
        return [key, splitFilterValues(key === 'model' ? value : value.toUpperCase()).join(',')]
      }
      if (NUMBER_FILTER_KEYS.includes(key)) return [key, cleanInteger(value)]
      return [key, value.trim()]
    })),
    search: smart.search || '',
    sort: SORT_OPTIONS.some(({ value }) => value === params.get('sort')) ? params.get('sort') : '',
    page: Math.max(1, Number(cleanInteger(params.get('page'))) || 1),
  }
}

export function buildCatalogRequest({ sort, page, ...filters }) {
  return {
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== '')),
    sortBy: sort || 'newest',
    page,
    limit: PAGE_SIZE,
  }
}

export function writeCatalogParams(params, values) {
  const next = new URLSearchParams(params)
  for (const key of [...FILTER_KEYS, ...Object.values(LEGACY_KEYS), 'search', 'sort', 'page']) {
    next.delete(key)
  }
  for (const [key, value] of Object.entries(values)) {
    if (value != null && value !== '' && (key !== 'page' || Number(value) > 1)) {
      next.set(key, String(value))
    }
  }
  return next
}

export function readFilterForm(formData) {
  const values = {}
  for (const key of FILTER_KEYS) {
    const raw = String(formData.get(key) ?? '').trim()
    if (raw && NUMBER_FILTER_KEYS.includes(key)) {
      const input = Number(raw)
      const amount = key === 'minPrice' || key === 'maxPrice' ? Math.round(input * 1_000_000) : input
      if (!Number.isSafeInteger(amount) || input < 0) {
        return { error: { field: key, message: 'Nhập số hợp lệ từ 0 trở lên.' } }
      }
      values[key] = String(amount)
    } else {
      values[key] = MULTI_FILTER_KEYS.includes(key) ? splitFilterValues(raw).join(',') : raw
    }
  }

  for (const [min, max, message] of [
    ['minPrice', 'maxPrice', 'Giá tối đa phải lớn hơn hoặc bằng giá tối thiểu.'],
    ['minYear', 'maxYear', 'Năm kết thúc phải lớn hơn hoặc bằng năm bắt đầu.'],
  ]) {
    if (values[min] && values[max] && Number(values[min]) > Number(values[max])) {
      return { error: { field: max, message } }
    }
  }
  return { values }
}

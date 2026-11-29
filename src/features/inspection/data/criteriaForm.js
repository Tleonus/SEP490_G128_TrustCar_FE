import { ITEM_RESULT } from '../constants/inspectionConstants'
import { isInspectionFolderUrl } from '../api/cloudinaryUpload'

export const ODO_FIELD = 'odo'
export const resultField = (id) => 'results.' + id

export function hydrateCriteria(record) {
  return {
    inspectionId: record._id,
    templateRevision: record.templateRevision,
    odo: record.odo ?? null,
    results: Object.fromEntries((record.results ?? []).map((row) => [row.criterionId, {
      criterionId: row.criterionId,
      outcome: row.outcome,
      note: row.note ?? '',
      evidenceImages: row.evidenceImages ?? [],
    }])),
  }
}

export function criteriaPatch(state, dirty) {
  if (!dirty.size) return null
  const patch = { baseRevision: state.templateRevision }
  if (dirty.has(ODO_FIELD)) patch.odo = state.odo
  const results = Object.values(state.results).filter(({ criterionId }) => dirty.has(resultField(criterionId)))
  if (results.length) patch.results = results
  return patch
}

export function criteriaIssues(state, groups, mileage, dirty) {
  const issues = []
  const add = (field, message, blocksSave = false) => issues.push({ field, message, blocksSave })
  if (!Number.isSafeInteger(state.odo) || state.odo < 0) {
    add(ODO_FIELD, 'Nhập số km thực đo là số nguyên từ 0.', dirty.has(ODO_FIELD))
  } else if (Number.isFinite(mileage) && state.odo < mileage) {
    add(ODO_FIELD, 'Số km thực đo phải từ số km trên hồ sơ trở lên.')
  }
  for (const { key, required } of groups) {
    const row = Object.hasOwn(state.results, key) ? state.results[key] : null
    const field = resultField(key)
    if (row && !Object.hasOwn(ITEM_RESULT, row.outcome)) {
      if (required || dirty.has(field)) add(field, 'Chọn kết quả cho tiêu chí này.', dirty.has(field))
    } else if (!row && required) {
      add(field, 'Chọn kết quả cho tiêu chí này.')
    } else if (row && dirty.has(field)) {
      if (row.note.length > 1000) add(field, 'Ghi chú tối đa 1.000 ký tự.', true)
      if (row.evidenceImages.length > 5 || row.evidenceImages.some((url) => !isInspectionFolderUrl(url, state.inspectionId))) {
        add(field, 'Chỉ giữ tối đa 5 ảnh đã tải lên cho phiếu này.', true)
      }
    }
  }
  return issues
}

export function criteriaErrorFields(details, groups, results) {
  return details.map(({ field, code, message }) => {
    const indexed = field?.match(/^results\.(\d+)(?:\.|$)/)
    const key = results[Number(indexed?.[1])]?.criterionId
    const target = groups.find((group) => field === resultField(group.key)) ??
      (key && groups.find((group) => group.key === key))
    const text = field === ODO_FIELD
      ? code === 'MILEAGE_DECREASE' ? 'Số km thực đo phải từ số km trên hồ sơ trở lên.' : 'Kiểm tra lại số km thực đo.'
      : target ? code === 'REQUIRED' ? 'Chọn kết quả cho tiêu chí này.' : 'Kiểm tra lại kết quả, ghi chú hoặc ảnh của tiêu chí.'
        : message
    return { field: target ? resultField(target.key) : field, message: text }
  })
}

export function isReinspectionCar(car) {
  return ['APPROVED_CPO', 'AVAILABLE'].includes(car?.status) &&
    car.isActive !== false && Boolean(car.cpoCertificateId?.trim())
}

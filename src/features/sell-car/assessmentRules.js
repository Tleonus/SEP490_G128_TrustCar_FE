/** Quy tắc của phiếu tự đánh giá: trường nào hiện, chọn từ kho xe, mục còn thiếu. Hàm thuần, không gọi API. */

export const VEHICLE_TYPE = 'vehicle_type'
export const GROUP = Object.freeze({ VEHICLE: 'VEHICLE', SELF: 'SELF', SELF_OTHER: 'SELF_OTHER', PHOTO: 'PHOTO', PHOTO_OTHER: 'PHOTO_OTHER' })
/** Các ô chọn theo kho xe, đi theo thứ tự lọc. */
export const STOCK_FIELDS = Object.freeze(['make', 'model', 'variant'])
export const YEAR = 'year'
const MAIN_FIELDS = new Set([...STOCK_FIELDS, YEAR, 'mileage'])

export const isBlank = (value) => (
  value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && value.length === 0)
)
export const inputIdOf = (field) => `live-sell-${field.id}`
const fits = (field, type) => !field.appliesTo || field.appliesTo.includes(type)
const keyOf = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F75 */
export const visibleFields = (fields, answers) => fields.filter((field) => fits(field, answers?.[VEHICLE_TYPE]))

/**
 * Các trường của phần thông tin xe, chia thành nhóm chính và chi tiết thêm.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F80
 */
export function vehicleGroups(fields, answers) {
  const shown = visibleFields(fields, answers).filter((field) => field.group === GROUP.VEHICLE && field.id !== VEHICLE_TYPE)
  const isMain = (field) => field.required || MAIN_FIELDS.has(field.id)
  return { main: shown.filter(isMain), more: shown.filter((field) => !isMain(field)) }
}

/**
 * Đổi loại xe thì nhập lại thông tin xe. Phiếu nháp cũ chưa có loại xe thì lần chọn đầu không xóa gì.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F88
 */
export const answersLostByType = (fields, answers, type) => (
  isBlank(answers[VEHICLE_TYPE]) || answers[VEHICLE_TYPE] === type ? []
    : fields.filter(({ id, group }) => group === GROUP.VEHICLE && id !== VEHICLE_TYPE && !isBlank(answers[id])).map(({ id }) => id)
)

/**
 * Năm sản xuất chọn từ năm nay lùi về, trong giới hạn của phiếu.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F89
 */
export function yearOptions({ min = 1980, max = Infinity } = {}, thisYear = new Date().getFullYear()) {
  const latest = Math.min(max, thisYear)
  return Array.from({ length: Math.max(latest - min + 1, 0) }, (_, index) => latest - index)
}

function unique(values) {
  const seen = new Map()
  for (const value of values) if (!isBlank(value) && !seen.has(keyOf(value))) seen.set(keyOf(value), typeof value === 'string' ? value.trim() : value)
  return [...seen.values()]
}

/**
 * Lựa chọn hãng, dòng và phiên bản; danh sách sau lọc theo các ô đã chọn trước đó.
 * Xe trong kho chưa ghi loại nhiên liệu thì hiện ở mọi loại.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F77
 */
export function stockOptions(items, answers) {
  const same = (item, field) => keyOf(item[field]) === keyOf(answers[field])
  const ofType = items.filter(({ vehicleType }) => !vehicleType || vehicleType === answers[VEHICLE_TYPE])
  const ofMake = ofType.filter((item) => same(item, 'make'))
  const ofModel = ofMake.filter((item) => same(item, 'model'))
  return {
    make: unique(ofType.map(({ make }) => make)),
    model: unique(ofMake.map(({ model }) => model)),
    variant: unique(ofModel.map(({ variant }) => variant)),
  }
}

/**
 * Giá trị tự nhập trùng một lựa chọn thì dùng đúng cách viết của lựa chọn đó.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F78
 */
export const matchOption = (options, value) => (isBlank(value) ? undefined : options.find((option) => keyOf(option) === keyOf(value)))

/**
 * Đổi một ô thì bỏ các ô sau đã chọn từ kho mà không còn hợp lệ; giá trị khách tự nhập được giữ.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F77
 */
export function stockChange(items, answers, fieldId, value) {
  const before = stockOptions(items, answers)
  const changes = { [fieldId]: value }
  for (const next of STOCK_FIELDS.slice(STOCK_FIELDS.indexOf(fieldId) + 1)) {
    if (matchOption(before[next], answers[next]) === undefined) continue
    const after = stockOptions(items, { ...answers, ...changes })
    if (matchOption(after[next], answers[next]) === undefined) changes[next] = null
  }
  return changes
}

/** Các mục khách tự đánh giá bằng ý kiến; mã của mục là mã ô ý kiến. */
export const criteriaOf = (fields) => fields.filter(({ group, part }) => group === GROUP.SELF && part === 'note')
  .map((note) => ({ id: note.id, label: note.label, guidance: note.guidance, note }))

/** Các chỗ đánh số cho tiêu chí khác hoặc ảnh khác; mã của chỗ là mã ô tên. */
export function placesOf(fields, group) {
  const places = new Map()
  for (const field of fields) {
    if (field.group === group) places.set(field.slot, { ...places.get(field.slot), [field.part]: field })
  }
  return [...places.values()].map((place) => ({ ...place, id: place.name.id }))
}

/**
 * Ô ghi chú của một mục ảnh.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F109
 */
export const photoNoteOf = (fields, photoId) => fields.find(({ group, part, about }) => (
  part === 'note' && about === photoId && (group === GROUP.PHOTO || group === GROUP.PHOTO_OTHER)
))

const partsOf = ({ name, note, photos }) => [name, note, photos].filter(Boolean).map(({ id }) => id)
export const hasContent = (place, answers) => partsOf(place).some((id) => !isBlank(answers[id]))
export const isOpen = (place, answers, opened) => opened.includes(place.id) || hasContent(place, answers)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F85 */
export const clearedPlace = (place) => Object.fromEntries(partsOf(place).map((id) => [id, null]))

/** Giữ thứ tự khách nhìn thấy: chỗ trống đầu tiên được dùng trước. */
export const freePlace = (places, answers, opened) => places.find((place) => !isOpen(place, answers, opened))

const isUnfinished = (place, answers) => isBlank(answers[place.note.id])

/**
 * Mã các mục phải sửa trước khi nộp, theo thứ tự trong phiếu.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F87
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F90
 */
export function missingIds(fields, answers, opened) {
  const required = visibleFields(fields, answers).filter((field) => field.required && isBlank(answers[field.id])).map(({ id }) => id)
  const criteria = criteriaOf(fields).filter((item) => isOpen(item, answers, opened) && isUnfinished(item, answers)).map(({ id }) => id)
  const others = placesOf(fields, GROUP.SELF_OTHER).filter((place) => isOpen(place, answers, opened)).flatMap((place) => [
    ...(isBlank(answers[place.name.id]) ? [place.name.id] : []),
    ...(isUnfinished(place, answers) ? [place.note.id] : []),
  ])
  const photos = placesOf(fields, GROUP.PHOTO_OTHER).filter((place) => isOpen(place, answers, opened)).flatMap((place) => [
    ...(isBlank(answers[place.name.id]) ? [place.name.id] : []),
    ...(isBlank(answers[place.photos.id]) ? [place.photos.id] : []),
  ])
  const found = new Set([...required, ...criteria, ...others, ...photos])
  return fields.map(({ id }) => id).filter((id) => found.has(id))
}

export function missingText(field) {
  if (field.part === 'note') return 'Ghi ý kiến của bạn cho mục này.'
  if (field.part === 'name') return 'Nhập tên cho mục này.'
  return 'Vui lòng hoàn tất mục này.'
}

/** Mã trường backend báo lỗi khi lưu hoặc nộp phiếu, bỏ tiền tố `answers.`. */
export function rejectedIds(error, fields) {
  const body = error?.response?.data
  if (body?.code !== 'VALIDATION_ERROR' || !Array.isArray(body.errors)) return []
  const known = new Set(fields.map(({ id }) => id))
  return body.errors.map(({ field }) => String(field ?? '').replace(/^answers\./, '')).filter((id) => known.has(id))
}

/** Chuỗi trắng, mục đã xóa hết ảnh và ghi chú của mục đó coi như bỏ trống; giá trị null xóa câu trả lời đã lưu. */
export function answersToSave(fields, answers) {
  const known = new Set(fields.map(({ id }) => id))
  const orphans = new Set(fields.filter(({ id, type }) => type === 'IMAGE' && isBlank(answers[id])).map(({ id }) => photoNoteOf(fields, id)?.id))
  return Object.fromEntries(Object.entries(answers).filter(([id]) => known.has(id))
    .map(([id, value]) => {
      if (isBlank(value) || orphans.has(id)) return [id, null]
      return [id, typeof value === 'string' ? value.trim() : value]
    }))
}

const shown = (field, answers) => {
  const value = field && answers[field.id]
  return isBlank(value) ? null : field.config?.options?.find(({ id }) => id === value)?.label ?? value
}

/**
 * Phiếu của khách theo cùng cách nhóm backend trả cho nhân viên.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F86
 */
export function groupAnswers(fields, answers) {
  const rated = (place) => ({ id: place.id, result: null, note: shown(place.note, answers) })
  const names = new Map(placesOf(fields, GROUP.PHOTO_OTHER).map((place) => [place.photos.id, shown(place.name, answers)]))
  return {
    vehicle: visibleFields(fields, answers).filter((field) => field.group === GROUP.VEHICLE && !isBlank(answers[field.id]))
      .map((field) => ({ id: field.id, label: field.label, value: shown(field, answers), unit: field.config?.unit ?? null })),
    criteria: criteriaOf(fields).map((item) => ({ ...rated(item), label: item.label, assessed: hasContent(item, answers) })),
    otherCriteria: placesOf(fields, GROUP.SELF_OTHER).filter((place) => shown(place.name, answers))
      .map((place) => ({ ...rated(place), label: shown(place.name, answers) })),
    photos: fields.filter((field) => field.type === 'IMAGE' && !isBlank(answers[field.id]))
      .map((field) => ({ id: field.id, label: names.get(field.id) ?? field.label, photoIds: answers[field.id], note: shown(photoNoteOf(fields, field.id), answers) })),
  }
}

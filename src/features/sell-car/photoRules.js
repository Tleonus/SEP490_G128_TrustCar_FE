/** Quy tắc của phần ảnh xe trong phiếu tự đánh giá. Hàm thuần, không gọi API. */

export const MAX_PHOTO_EDGE = 2560
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const PHOTO_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp'])

export const isPhotoField = (field) => field.type === 'IMAGE'
export const photoIdsOf = (answers, fieldId) => (Array.isArray(answers?.[fieldId]) ? answers[fieldId] : [])

const isMissing = (field, answers) => (
  isPhotoField(field) && field.required && photoIdsOf(answers, field.id).length < Math.max(field.config?.minCount ?? 0, 1)
)

/**
 * Mã các mục ảnh bắt buộc chưa có ảnh, theo thứ tự trong phiếu.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F28
 */
export const missingPhotoIds = (fields, answers) => (fields ?? []).filter((field) => isMissing(field, answers)).map(({ id }) => id)

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F25 */
export function photoProgress(fields, answers) {
  const total = fields.filter((field) => isPhotoField(field) && field.required).length
  const done = total - missingPhotoIds(fields, answers).length
  return { done, total, text: `Đã có ${done}/${total} ảnh bắt buộc` }
}

export const roomFor = (field, answers, pendingCount = 0) => (
  Math.max((field.config?.maxCount ?? 1) - photoIdsOf(answers, field.id).length - pendingCount, 0)
)

/** Ảnh đang gửi dở của một mục thì chưa bỏ mục đó được. */
export const sendingTo = (pending, fieldId) => pending.some((item) => item.fieldId === fieldId && item.status !== 'failed')

/**
 * Kích thước sau khi thu nhỏ, giữ nguyên tỷ lệ và không phóng to ảnh nhỏ.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F26
 */
export function fitWithin(width, height, maxEdge = MAX_PHOTO_EDGE) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

const responseOf = (error) => error?.response?.data
export const photoFailure = (code) => Object.assign(new Error(code), { code })

const PHOTO_ERRORS = {
  PHOTO_TYPE: 'Chỉ nhận ảnh JPG, PNG hoặc WebP. Hãy chụp ảnh mới hoặc chọn ảnh khác.',
  PHOTO_UNREADABLE: 'Trình duyệt không mở được ảnh này. Hãy chụp ảnh mới hoặc chọn ảnh JPG khác.',
  PHOTO_TOO_LARGE: 'Ảnh vẫn lớn hơn 5 MB sau khi thu nhỏ. Hãy chọn ảnh khác.',
  ASSESSMENT_EVIDENCE_LIMIT: 'Mục này đã đủ số ảnh. Xóa một ảnh trước khi thêm ảnh khác.',
  ASSESSMENT_MEDIA_UNAVAILABLE: 'Hệ thống chưa lưu được ảnh. Vui lòng thử lại.',
  ASSESSMENT_DRAFT_CONFLICT: 'Phiếu vừa thay đổi ở nơi khác. Vui lòng thử lại.',
  ASSESSMENT_DRAFT_LOCKED: 'Phiếu đã nộp nên không đổi ảnh được nữa. Tải lại trang để xem.',
  VALIDATION_ERROR: 'Hệ thống không nhận ảnh này. Hãy chọn ảnh khác.',
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F27 */
export function photoErrorText(error) {
  const code = responseOf(error)?.code ?? (error?.response ? null : error?.code)
  if (PHOTO_ERRORS[code]) return PHOTO_ERRORS[code]
  return error?.response ? 'Hệ thống chưa thể xử lý ảnh. Vui lòng thử lại.' : 'Mất kết nối khi gửi ảnh. Kiểm tra mạng rồi thử lại.'
}

/** Thử lại cùng tệp chỉ có ích khi lỗi không nằm ở chính tệp đó. */
export const canRetryPhoto = (error) => (
  !['PHOTO_TYPE', 'PHOTO_UNREADABLE', 'PHOTO_TOO_LARGE'].includes(error?.code) && responseOf(error)?.code !== 'VALIDATION_ERROR'
)

/** Mã các mục còn thiếu do backend trả về, hoặc null khi lỗi không phải thiếu ảnh. */
export function photosRequiredBy(error) {
  const body = responseOf(error)
  return body?.code === 'ASSESSMENT_PHOTOS_REQUIRED' ? (body.errors ?? []).map(({ field }) => field) : null
}

/**
 * Gom ảnh theo từng mục, giữ thứ tự backend trả về.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F30
 */
export function groupPhotos(evidence) {
  const groups = new Map()
  for (const item of evidence) {
    if (!groups.has(item.fieldId)) groups.set(item.fieldId, { id: item.fieldId, label: item.label, photos: [] })
    groups.get(item.fieldId).photos.push(item)
  }
  return [...groups.values()]
}

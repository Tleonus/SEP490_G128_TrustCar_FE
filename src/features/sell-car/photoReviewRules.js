import { isScored, needsReason, NEEDS_VISIT } from './scoreRules'

/** Lần 1 chấm theo từng mục ảnh khách gửi; mục do nhân viên tự thêm nằm riêng ở dưới. */

const STAFF_ITEM = 'staff-'

export const newStaffItemId = () => (
  `${STAFF_ITEM}${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`
)

export const reviewItemId = (id) => `review-item-${id}`

/**
 * Mục ảnh luôn đủ và đứng trước, giữ kết quả đã có. Tiêu chí của bản nháp cũ chỉ được giữ khi đã chấm hoặc có ghi chú,
 * vì hồ sơ có ảnh không chấm các tiêu chí đó nữa.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F98
 */
export function reviewChecklist(photoReview = [], saved = []) {
  const known = new Map(saved.map((item) => [item.id, item]))
  const photoIds = new Set(photoReview.map(({ id }) => id))
  const kept = saved.filter((item) => !photoIds.has(item.id) && (!photoReview.length || isScored(item) || item.note || item.id.startsWith(STAFF_ITEM)))
  return [...photoReview.map(({ id, label }) => ({ ...known.get(id), id, label })), ...kept]
    .map(({ id, label, score, result, note }) => ({ id, label, score: score ?? null, result: result === NEEDS_VISIT ? result : null, note: note ?? '' }))
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F94 */
export const countReviewed = (items) => items.filter(isScored).length

/**
 * Câu báo lỗi theo từng mục, để đánh dấu đúng chỗ cần sửa.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F95
 */
export function findItemErrors(items) {
  return Object.fromEntries(items.flatMap((item) => {
    if (!isScored(item)) return [[item.id, 'Chọn điểm hoặc "Cần xem trực tiếp".']]
    return needsReason(item) && !item.note?.trim() ? [[item.id, 'Dưới 5 điểm thì ghi rõ lý do.']] : []
  }))
}

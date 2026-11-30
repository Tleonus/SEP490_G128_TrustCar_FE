// Sức chứa mỗi khung lái thử (số khách tối đa trong cùng một khung giờ) và các khung giờ lái thử.
// Admin chỉnh được cả hai; BE kiểm tra lại (thứ tự tăng dần, cách nhau ít nhất một lượt lái thử).
export const FIXED_SLOT_STARTS = ['08:00', '10:00', '13:00', '15:00'] // mặc định khi BE chưa có cấu hình
export const MAX_GUESTS_MIN = 1
export const MAX_GUESTS_MAX = 100
export const SLOT_GAP_MIN = 90 // một lượt lái thử kéo dài 90 phút
export const MAX_SLOTS = 10

/** @returns {string|null} Nội dung lỗi, hoặc null khi hợp lệ. */
export function validateMaxGuests(value) {
  if (!Number.isInteger(value) || value < MAX_GUESTS_MIN || value > MAX_GUESTS_MAX) {
    return `Số khách mỗi khung phải từ ${MAX_GUESTS_MIN} đến ${MAX_GUESTS_MAX}.`
  }
  return null
}

const toMinutes = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? '') ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : NaN)

/** Khung giờ lái thử: 1–10 giờ dạng HH:MM, tăng dần, cách nhau ít nhất 90 phút. @returns {string|null} */
export function validateSlotTimes(list) {
  if (!Array.isArray(list) || list.length === 0) return 'Cần ít nhất một khung giờ lái thử.'
  if (list.length > MAX_SLOTS) return `Tối đa ${MAX_SLOTS} khung giờ mỗi ngày.`
  const minutes = list.map(toMinutes)
  if (minutes.some(Number.isNaN)) return 'Giờ phải đúng dạng HH:MM.'
  for (let i = 1; i < minutes.length; i += 1) {
    if (minutes[i] - minutes[i - 1] < SLOT_GAP_MIN) {
      return `Các khung phải tăng dần và cách nhau ít nhất ${SLOT_GAP_MIN} phút (${list[i - 1]} → ${list[i]}).`
    }
  }
  return null
}

/** Xếp lại giờ tăng dần (bỏ ô trống). */
export const sortSlotTimes = (list) => [...list].filter(Boolean).sort()

/** Số khách tối đa trong một ngày: mọi khung đều đầy. */
export const maxGuestsPerDay = (maxGuestsPerSlot, slots = FIXED_SLOT_STARTS) =>
  Number.isInteger(maxGuestsPerSlot) && maxGuestsPerSlot > 0 ? slots.length * maxGuestsPerSlot : 0

/**
 * Chỉ gửi trường đã đổi (sức chứa, khung giờ). BE ghép với phần còn lại của cấu hình hiện có
 * (giờ mở/đóng, nghỉ trưa, độ dài khung), nên các trường đó không bị ghi đè.
 */
export function buildCapacityChanges(form, saved) {
  const changes = {}
  if (form.maxGuestsPerSlot !== saved.maxGuestsPerSlot) changes.maxGuestsPerSlot = form.maxGuestsPerSlot
  if (JSON.stringify(form.slotTimes ?? null) !== JSON.stringify(saved.slotTimes ?? null)) changes.slotTimes = form.slotTimes
  return changes
}

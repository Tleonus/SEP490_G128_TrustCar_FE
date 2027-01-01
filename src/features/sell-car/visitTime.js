/**
 * Ngày giờ khách có thể mang xe đến: từ ngày hôm sau đến 30 ngày, trong giờ mở cửa, tính theo giờ
 * Việt Nam bất kể múi giờ của máy. Backend kiểm tra lại cùng quy tắc.
 */
const DAY_MS = 86400000
const VIETNAM_OFFSET_MS = 7 * 3600000
const MAX_DAYS_AHEAD = 30
const STEP_MINUTES = 30
/** Dùng khi backend chưa trả thời lượng buổi hẹn. */
const VISIT_MINUTES = 120
const MAX_RESULT_DAYS = 14

const dateKey = (ms) => new Date(ms + VIETNAM_OFFSET_MS).toISOString().slice(0, 10)
const holidayKey = (value) => (value.length === 10 ? value : dateKey(Date.parse(value)))
/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. */
export const vietnamDate = dateKey

/**
 * Khách được ghi là đến từ đầu ngày hẹn, và chỉ bị ghi là không đến khi đã qua giờ hẹn.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F32
 */
export const visitWindow = ({ scheduledAt }, now) => ({
  arrive: dateKey(now) >= dateKey(Date.parse(scheduledAt)), miss: now > Date.parse(scheduledAt),
})

const minutesOf = (time) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}
const timeOf = (minutes) => [Math.floor(minutes / 60), minutes % 60].map((part) => String(part).padStart(2, '0')).join(':')

function startTimes(openTime, closeTime, visitMinutes) {
  const times = []
  for (let minute = minutesOf(openTime); minute <= minutesOf(closeTime) - visitMinutes; minute += STEP_MINUTES) times.push(timeOf(minute))
  return times
}

/** Các ngày showroom mở cửa, từ ngày mai tới `limit` ngày sau. */
function openDays({ weeklySchedule = [], holidays = [] } = {}, now, limit) {
  const closed = new Set(holidays.map(holidayKey))
  const days = []
  for (let ahead = 1; ahead <= limit; ahead += 1) {
    const date = dateKey(now + ahead * DAY_MS)
    const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay()
    const day = weeklySchedule.find((item) => item.dayOfWeek === dayOfWeek)
    if (!day?.isOpen || !day.openTime || !day.closeTime || closed.has(date)) continue
    const [year, month, dayOfMonth] = date.split('-')
    const weekday = day.label ?? (dayOfWeek === 0 ? 'Chủ nhật' : `Thứ ${dayOfWeek + 1}`)
    days.push({ date, label: `${weekday}, ${dayOfMonth}/${month}/${year}`, openTime: day.openTime, closeTime: day.closeTime })
  }
  return days
}

/**
 * Giờ đến phải đủ cho cả buổi hẹn trước khi showroom đóng cửa.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F06
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F129
 */
export function visitDays(businessHours, now) {
  const visitMinutes = businessHours?.visitMinutes ?? VISIT_MINUTES
  return openDays(businessHours, now, MAX_DAYS_AHEAD)
    .map(({ date, label, openTime, closeTime }) => ({ date, label, times: startTimes(openTime, closeTime, visitMinutes) }))
    .filter(({ times }) => times.length > 0)
}

/**
 * Ngày có thể hẹn trả kết quả khi xe cần kiểm tra thêm.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F136
 */
export const resultDays = (businessHours, now) => openDays(businessHours, now, MAX_RESULT_DAYS)

export const toVisitAt = (date, time) => `${date}T${time}:00+07:00`

const visitFormat = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
})
const dayFormat = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })
export const formatDate = (value) => dayFormat.format(new Date(value))
export const formatVisit = (value) => visitFormat.format(new Date(value))

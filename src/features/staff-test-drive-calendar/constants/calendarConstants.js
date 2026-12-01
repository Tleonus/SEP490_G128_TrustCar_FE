// Hằng số của lịch lái thử cho nhân viên.
// Ref: .sdd/features/staff-test-drive-calendar/SPEC.md (CF2, CF6, CF7, CF12)

import { FIXED_SLOT_STARTS, validateSlotTimes } from '../../test-drive-settings/utils/testDriveCapacity'

/**
 * Khung giờ lái thử mỗi ngày (giờ VN). Mặc định 4 khung; Admin đổi được (testDrive.slotTimes), lịch gọi
 * `setSlotTimes` sau khi đọc cấu hình. Lượt có giờ khác (dữ liệu cũ) vào khối `OTHER_SLOT`.
 */
// `let` có chủ đích: import ES là liên kết sống, lưới tuần / ngày luôn đọc danh sách mới nhất
export let SLOT_TIMES = Object.freeze([...FIXED_SLOT_STARTS])

/** Dùng `list` làm khung giờ (danh sách sai thì bỏ qua, giữ khung đang có). Trả về khung đang dùng. */
export function setSlotTimes(list) {
  if (validateSlotTimes(list) === null) SLOT_TIMES = Object.freeze([...list])
  return SLOT_TIMES
}
export const OTHER_SLOT = 'other'
export const OTHER_SLOT_LABEL = 'Giờ khác'

/** BE cắt mỗi trang tối đa 50 lượt (`MAX_PAGE_SIZE`); tải tối đa 16 trang (800 lượt) mỗi lần xem. */
export const PAGE_LIMIT = 50
export const MAX_PAGES = 16
export const MAX_VISITS = PAGE_LIMIT * MAX_PAGES

/** Số dòng lượt hiện trong một ô ngày của lưới tháng; phần còn lại là "+N lượt nữa". */
export const MAX_LINES_PER_DAY = 3

export const NARROW_QUERY = '(max-width: 640px)'

export const MODE = Object.freeze({ MONTH: 'month', WEEK: 'week' })

export const UNAVAILABLE_CAR_LABEL = 'Xe không còn bán'

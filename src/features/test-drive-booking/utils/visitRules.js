// Luật hiển thị lượt lái thử: hủy được không, nút nào của nhân viên bật, xe nào đã bị hủy.
// BE vẫn là nguồn quyết định; các hàm này chỉ để bật/tắt nút và gợi ý.
// Ref: .sdd/features/test-drive-booking/SPEC.md#REQ-F10, #REQ-F11, #REQ-F15 và BE Spec C5

import { ADD_CAR_MIN_HOURS, LATE_CANCEL_HOURS, MAX_CARS } from '../constants/testDriveConstants'
import { hoursUntil } from './vnTime'

const OPEN = ['PENDING', 'CONFIRMED']

export const isOpenVisit = (visit) => OPEN.includes(visit?.status)

/**
 * Khách tự hủy được khi lượt còn "Chờ xác nhận" và chưa tới giờ hẹn.
 * Lượt đã xác nhận thì phải gọi showroom (BE từ chối APPOINTMENT_CONFIRMED_CALL_SHOWROOM).
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F11
 */
export function canCancel(visit, now = new Date()) {
  return visit?.status === 'PENDING' && hoursUntil(visit.scheduledAt, now) > 0
}

/** Lượt đã xác nhận, chưa tới giờ: khách không còn nút nào, chỉ có lời nhắc gọi showroom. */
export function needsCallToChange(visit, now = new Date()) {
  return visit?.status === 'CONFIRMED' && hoursUntil(visit.scheduledAt, now) > 0
}

/** Các lịch con còn mở (xe còn trong lượt). */
export const openAppointments = (visit) => (visit?.appointments ?? []).filter((a) => OPEN.includes(a.status))

/**
 * Khách thêm được xe vào lượt khi lượt còn "Chờ xác nhận", chưa đủ MAX_CARS xe và còn hơn
 * ADD_CAR_MIN_HOURS giờ (cùng luật đặt trước tối thiểu của BE). BE vẫn kiểm tra lại.
 */
export function canAddCar(visit, now = new Date()) {
  return visit?.status === 'PENDING'
    && openAppointments(visit).length < MAX_CARS
    && hoursUntil(visit.scheduledAt, now) >= ADD_CAR_MIN_HOURS
}

/**
 * Hủy bây giờ sẽ bị ghi nhận "hủy sát giờ"? (< 12 giờ trước giờ hẹn). Chỉ là gợi ý;
 * BE còn miễn cho 30 phút đầu sau khi đặt nên cảnh báo chỉ nói "có thể".
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F11
 */
export function isLateHint(visit, now = new Date()) {
  return canCancel(visit, now) && hoursUntil(visit.scheduledAt, now) < LATE_CANCEL_HOURS
}

/**
 * Xe này đã bị tự hủy riêng (lượt chưa hủy mà lịch con đã hủy; chỉ xảy ra khi xe ngừng bán).
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F10
 */
export const isCarCancelled = (visit, appointment) =>
  appointment?.status === 'CANCELLED' && visit?.status !== 'CANCELLED'

/**
 * Các thao tác nhân viên được bật theo bảng chuyển trạng thái C5.
 * `COMPLETED` / `NO_SHOW` chỉ khi đã tới giờ hẹn.
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F15
 * @returns {string[]} danh sách trạng thái đích
 */
export function staffActions(visit, now = new Date()) {
  const started = isPastStart(visit, now)
  // quá giờ mà chưa xác nhận: xác nhận không còn ý nghĩa, chỉ hủy
  if (visit?.status === 'PENDING') return started ? ['CANCELLED'] : ['CONFIRMED', 'CANCELLED']
  if (visit?.status !== 'CONFIRMED') return []
  // đã xác nhận, tới giờ hẹn: chỉ còn chốt kết quả (khách đến / vắng mặt)
  return started ? ['COMPLETED', 'NO_SHOW'] : ['CANCELLED']
}

/**
 * MỘT việc cần làm tiếp theo của lượt (thay cho nhiều nhãn chồng nhau), theo thứ tự ưu tiên.
 * @returns {{ key: string, label: string, hint: string, color: string } | null}
 */
export function nextTodo(visit, now = new Date()) {
  if (!isOpenVisit(visit)) return null
  const past = isPastStart(visit, now)
  if (visit.needsStaff && !past) {
    return { key: 'STAFF', label: 'Thiếu nhân viên', hint: 'Chưa ai đi làm để phụ trách. Bấm "Đổi người" hoặc gọi khách đổi giờ.', color: 'red' }
  }
  if (past && visit.status === 'PENDING') {
    return { key: 'EXPIRED', label: 'Quá giờ, chưa xác nhận', hint: 'Lượt đã qua mà chưa ai xác nhận. Bấm "Hủy lượt" để đóng.', color: 'volcano' }
  }
  if (past) {
    return { key: 'OUTCOME', label: 'Cần chốt kết quả', hint: 'Đã qua giờ hẹn. Bấm "Hoàn tất" nếu khách đến, "Vắng mặt" nếu không.', color: 'volcano' }
  }
  if (visit.status === 'PENDING') {
    return { key: 'CONFIRM', label: 'Cần xác nhận', hint: 'Khách mới đặt. Gọi khách rồi bấm "Xác nhận" hoặc "Hủy lượt".', color: 'blue' }
  }
  if (visit.needsReminderCall) {
    return { key: 'REMIND', label: 'Gọi nhắc', hint: 'Sắp tới giờ hẹn. Gọi nhắc khách.', color: 'gold' }
  }
  return null
}

/** Đã tới / quá giờ hẹn. */
export function isPastStart(visit, now = new Date()) {
  return hoursUntil(visit?.scheduledAt, now) <= 0
}

/** Nhân viên còn đổi lịch / đổi người phụ trách được: lượt còn mở và chưa tới giờ hẹn. */
export function canStaffChange(visit, now = new Date()) {
  return isOpenVisit(visit) && !isPastStart(visit, now)
}

/**
 * Id các xe "không còn bán" của lượt, để nhân viên gọi báo khách: xe bị tự hủy hoặc xe còn lịch mở
 * nhưng trạng thái hiện tại không phải AVAILABLE.
 * @ears .sdd/features/test-drive-booking/SPEC.md#REQ-F13
 */
export function unavailableCarIds(visit) {
  return (visit?.appointments ?? [])
    .filter((a) => isCarCancelled(visit, a)
      || visit.cancellationType === 'CAR_UNAVAILABLE'
      || (OPEN.includes(a.status) && a.car?.status && a.car.status !== 'AVAILABLE'))
    .map((a) => a.car?._id)
    .filter(Boolean)
}

export const hasUnavailableCar = (visit) => unavailableCarIds(visit).length > 0

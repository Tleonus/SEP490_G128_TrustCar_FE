import { forgetDemoRequests } from './demoCleanup'
import { stalePriceKeys } from './sellRequestRules'

/** Trình duyệt chỉ nhớ mã phiếu nháp; nội dung phiếu nằm ở hệ thống và chỉ chủ tài khoản đọc được. */
const keyOf = (owner) => `trustcar:cpo-assessment:${owner}`

function attempt(action) {
  try {
    return action()
  } catch {
    // Chế độ riêng tư có thể chặn bộ nhớ; phiếu vẫn dùng được, chỉ không tự mở lại.
    return null
  }
}

/** Dùng localStorage để đóng trình duyệt rồi mở lại vẫn thấy phiếu đang làm. */
export const readDraftId = (owner) => attempt(() => localStorage.getItem(keyOf(owner)) ?? sessionStorage.getItem(keyOf(owner)))
export const rememberDraft = (owner, id) => attempt(() => localStorage.setItem(keyOf(owner), id))
export const forgetDraft = (owner) => attempt(() => {
  sessionStorage.removeItem(keyOf(owner))
  localStorage.removeItem(keyOf(owner))
})

/**
 * Bản cũ lưu giá hệ thống và hồ sơ mẫu trong trình duyệt; nay khách chỉ thấy giá do showroom gửi.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F02
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F18
 */
export function forgetOldBrowserData() {
  forgetDemoRequests()
  attempt(() => stalePriceKeys(Object.keys(sessionStorage)).forEach((key) => sessionStorage.removeItem(key)))
}

/**
 * Xóa hồ sơ mẫu mà bản cũ lưu trong trình duyệt, vì có tên và số điện thoại đã nhập thử.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F18
 */
export function forgetDemoRequests() {
  try {
    window.indexedDB?.deleteDatabase('trustcar-sell-car-demo')
  } catch { /* Trình duyệt chặn bộ nhớ thì cũng không có dữ liệu cũ. */ }
}

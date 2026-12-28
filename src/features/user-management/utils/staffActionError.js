/** Lỗi nghiệp vụ của API người dùng mà backend trả tiếng Anh. */
const MESSAGES = {
  LAST_ADMIN: 'Phải còn ít nhất một Quản lý đang hoạt động.',
  REASON_REQUIRED: 'Vui lòng nhập lý do thu hồi vai trò Quản lý.',
}

/**
 * Câu báo lỗi khi đổi vai trò, khóa hoặc mở khóa một nhân sự.
 *
 * @ears .sdd/features/role-restructure/SPEC.md#REQ-F08
 */
export function staffActionError(error, fallback) {
  const { code, message } = error?.response?.data ?? {}
  return (Object.hasOwn(MESSAGES, code ?? '') ? MESSAGES[code] : message) || fallback
}

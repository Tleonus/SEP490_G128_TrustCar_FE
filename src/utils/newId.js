/** Mã ngẫu nhiên. Trình duyệt không có `randomUUID` (trang không chạy HTTPS) thì tự ghép. */
export const newId = (prefix = 'ref') => globalThis.crypto?.randomUUID?.() || `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`

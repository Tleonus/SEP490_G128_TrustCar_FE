import { getUser } from '../../utils/tokenStorage'

/**
 * Ảnh hồ sơ đã tải, giữ trong bộ nhớ của tab để mở lại không phải tải lần nữa. Backend cấm trình
 * duyệt lưu ảnh riêng tư xuống đĩa, nên ảnh chỉ nằm ở đây, mất khi đóng tab hoặc đổi tài khoản.
 */
const MAX_PHOTOS = 80
const photos = new Map()
let owner = null

export async function cachedPhoto(key, download, currentUser = getUser()) {
  const user = currentUser?._id ?? currentUser?.id ?? null
  if (user !== owner) {
    photos.clear()
    owner = user
  }
  const saved = photos.get(key)
  if (saved) return saved
  const photo = await download()
  // Người dùng có thể đã đổi trong lúc chờ tải.
  if (user === null || user !== owner) return photo
  photos.set(key, photo)
  if (photos.size > MAX_PHOTOS) photos.delete(photos.keys().next().value)
  return photo
}

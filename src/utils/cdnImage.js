/**
 * Ảnh xe lưu trên Cloudinary, vốn là CDN. Chèn kích thước vào URL thì CDN trả bản nhỏ vừa khung,
 * tự chọn AVIF/WebP theo trình duyệt và giữ sẵn bản đó cho lần xem sau.
 *
 * Chỉ dùng khi hiển thị. URL gửi lại cho backend phải là URL gốc, vì backend chỉ nhận ảnh gốc.
 */

const UPLOAD_URL = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/

/** Ít mức kích thước thì nhiều trang dùng chung một bản, CDN ít phải tạo ảnh mới. */
export const ImageWidth = Object.freeze({ THUMB: 160, SMALL: 320, CARD: 480, MEDIUM: 960, LARGE: 1280, FULL: 1920 })

/** Ảnh ở nơi khác, ảnh trong máy (blob:) và giá trị rỗng được trả lại nguyên vẹn. */
export function cdnImage(url, width) {
  if (typeof url !== 'string') return url
  return url.replace(UPLOAD_URL, `$1c_limit,f_auto,q_auto,w_${width}/$2`)
}

/** Hai bản cho màn hình thường và màn hình nét gấp đôi; undefined khi ảnh không nằm trên CDN. */
export function cdnSrcSet(url, width) {
  if (typeof url !== 'string' || !UPLOAD_URL.test(url)) return undefined
  return `${cdnImage(url, width)} 1x, ${cdnImage(url, width * 2)} 2x`
}

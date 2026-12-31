/** Thu nhỏ và nén ảnh ngay trong trình duyệt, để không gửi ảnh gốc nhiều MB từ điện thoại lên mạng. */

const JPEG = 'image/jpeg'

/** Kích thước sau khi thu nhỏ, giữ nguyên tỷ lệ và không phóng to ảnh nhỏ. */
export function fitWithin(width, height, maxEdge) {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

async function redraw(file, { maxEdge, quality }) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const canvas = document.createElement('canvas')
  try {
    Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, maxEdge))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available.')
    context.imageSmoothingQuality = 'high'
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, JPEG, quality) })
    if (!blob) throw new Error('The image could not be encoded.')
    return blob
  } finally {
    bitmap.close()
    // Trả bộ nhớ ngay; điện thoại yếu dễ hết bộ nhớ khi gửi nhiều ảnh lớn.
    canvas.width = 0
    canvas.height = 0
  }
}

let line = Promise.resolve()

/**
 * Vẽ lại ảnh thành JPEG nhỏ hơn, không còn vị trí chụp. Mỗi lúc chỉ xử lý một ảnh: mở vài ảnh
 * 12 MP cùng lúc chiếm hàng trăm MB bộ nhớ và làm trang bị khựng.
 */
export function shrinkImage(file, options) {
  const result = line.then(() => redraw(file, options))
  line = result.catch(() => {})
  return result
}

/** Như trên, nhưng ảnh trình duyệt không mở được thì gửi nguyên bản để backend tự kiểm tra. */
export async function shrinkOrKeep(file, options) {
  try {
    const blob = await shrinkImage(file, options)
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'anh-xe'}.jpg`, { type: JPEG })
  } catch {
    return file
  }
}

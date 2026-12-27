import { fitWithin, MAX_PHOTO_BYTES, PHOTO_TYPES, photoFailure } from './photoRules'

const QUALITIES = [0.86, 0.7]

const toJpeg = (canvas, quality) => new Promise((resolve) => { canvas.toBlob(resolve, 'image/jpeg', quality) })

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw photoFailure('PHOTO_UNREADABLE')
  }
}

/**
 * Vẽ lại mọi ảnh, kể cả ảnh nhỏ: ảnh mới không mang theo vị trí chụp hay dữ liệu khác của tệp gốc.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F26
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F27
 */
export async function preparePhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) throw photoFailure('PHOTO_TYPE')
  const bitmap = await decode(file)
  const canvas = document.createElement('canvas')
  try {
    Object.assign(canvas, fitWithin(bitmap.width, bitmap.height))
    const context = canvas.getContext('2d')
    if (!context) throw photoFailure('PHOTO_UNREADABLE')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of QUALITIES) {
      const blob = await toJpeg(canvas, quality)
      if (!blob) throw photoFailure('PHOTO_UNREADABLE')
      if (blob.size <= MAX_PHOTO_BYTES) return new File([blob], 'anh-xe.jpg', { type: 'image/jpeg' })
    }
    throw photoFailure('PHOTO_TOO_LARGE')
  } finally {
    bitmap.close()
    // Trả bộ nhớ ngay; điện thoại yếu dễ hết bộ nhớ khi gửi nhiều ảnh lớn.
    canvas.width = 0
    canvas.height = 0
  }
}

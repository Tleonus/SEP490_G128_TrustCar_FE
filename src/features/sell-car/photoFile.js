import { shrinkImage } from '../../utils/shrinkImage'
import { MAX_PHOTO_BYTES, MAX_PHOTO_EDGE, PHOTO_TYPES, photoFailure } from './photoRules'

const QUALITY = 0.82

/**
 * Vẽ lại mọi ảnh, kể cả ảnh nhỏ: ảnh mới không mang theo vị trí chụp hay dữ liệu khác của tệp gốc.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F26
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F27
 */
export async function preparePhoto(file) {
  if (!PHOTO_TYPES.includes(file.type)) throw photoFailure('PHOTO_TYPE')
  const blob = await shrinkImage(file, { maxEdge: MAX_PHOTO_EDGE, quality: QUALITY }).catch(() => {
    throw photoFailure('PHOTO_UNREADABLE')
  })
  if (blob.size > MAX_PHOTO_BYTES) throw photoFailure('PHOTO_TOO_LARGE')
  return new File([blob], 'anh-xe.jpg', { type: 'image/jpeg' })
}

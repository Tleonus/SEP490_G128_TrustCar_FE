import { MAX_FILES_PER_REQUEST } from '../../car-images/constants/carImageConstants.js';

/**
 * Gửi ảnh đã chọn lên xe vừa lưu, mỗi lượt tối đa 10 ảnh. Ảnh gắn sao đi đầu tiên vì Backend lấy
 * ảnh đầu tiên làm ảnh chính khi xe chưa có ảnh chính.
 *
 * Trả về những ảnh chưa gửi được, để lần bấm lưu sau chỉ gửi phần còn thiếu, không gửi trùng.
 *
 * @param {string} carId
 * @param {Array<{ file: File, isPrimary?: boolean }>} images
 * @param {(carId: string, files: File[], options: { setFirstAsPrimary: boolean }) => Promise<unknown>} upload
 * @returns {Promise<{ remaining: Array, error: unknown }>}
 */
export async function uploadIntakeImages(carId, images, upload) {
  let remaining = [...images].sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)));
  while (remaining.length > 0) {
    try {
      await upload(
        carId,
        remaining.slice(0, MAX_FILES_PER_REQUEST).map(({ file }) => file),
        { setFirstAsPrimary: true },
      );
    } catch (error) {
      return { remaining, error };
    }
    remaining = remaining.slice(MAX_FILES_PER_REQUEST);
  }
  return { remaining, error: null };
}

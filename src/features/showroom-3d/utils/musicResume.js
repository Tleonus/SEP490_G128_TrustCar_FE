/**
 * Nhạc nền showroom 3D: bài nào, và nhớ đang phát tới giây thứ mấy để vào lại thì phát tiếp.
 * @ears .sdd/features/showroom-3d/SPEC.md#REQ-F20
 */
export const SHOWROOM_MUSIC = Object.freeze({ videoId: 'zA04SiNiLYk', volume: 40 })

export const MUSIC_KEY = 'tc-showroom-music'

/** Giây bắt đầu khi vào lại trang; bài khác, dữ liệu hỏng hoặc trình duyệt chặn lưu thì về 0. */
export function readMusicPosition(videoId, storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(MUSIC_KEY) || 'null')
    if (!saved || saved.videoId !== videoId) return 0
    const t = Number(saved.t)
    return Number.isFinite(t) && t > 0 ? t : 0
  } catch {
    return 0
  }
}

/** Lưu giây đang phát; gần hết bài (còn < 2 s) thì lưu 0 để lần sau phát lại từ đầu. */
export function saveMusicPosition(videoId, seconds, duration = 0, storage = globalThis.localStorage) {
  const t = Number(seconds)
  if (!Number.isFinite(t) || t < 0) return
  const nearEnd = duration > 0 && duration - t < 2
  try {
    storage?.setItem(MUSIC_KEY, JSON.stringify({ videoId, t: nearEnd ? 0 : Math.floor(t) }))
  } catch {
    // trình duyệt chặn lưu (chế độ ẩn danh...): lần sau phát từ đầu
  }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { SHOWROOM_MUSIC, readMusicPosition, saveMusicPosition } from '../utils/musicResume'

const PLAYING = 1
const ENDED = 0
const SAVE_EVERY_MS = 3000
const GESTURES = ['pointerdown', 'keydown', 'touchstart']

let apiPromise = null

/** Tải YouTube IFrame Player API một lần cho cả trang (không thêm package). */
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        previous?.()
        resolve(window.YT)
      }
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      script.onerror = () => {
        apiPromise = null
        reject(new Error('Không tải được trình phát YouTube'))
      }
      document.head.appendChild(script)
    })
  }
  return apiPromise
}

/** Tạo trình phát: âm lượng vừa phải, phát từ giây đã lưu, hết bài thì quay lại đầu. */
function createPlayer(YT, mount, start, { onState, onFail }) {
  const { videoId, volume } = SHOWROOM_MUSIC
  return new YT.Player(mount, {
    videoId,
    width: 200,
    height: 200,
    playerVars: { autoplay: 1, start: Math.floor(start), controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
    events: {
      onReady: (e) => {
        e.target.setVolume(volume)
        e.target.playVideo()
      },
      onStateChange: (e) => {
        if (e.data === ENDED) {
          e.target.seekTo(0, true)
          e.target.playVideo()
        }
        onState(e.data === PLAYING)
      },
      onError: onFail,
    },
  })
}

/**
 * Nhạc nền showroom: vào trang thì phát (trình duyệt chặn tự phát thì phát ở lần bấm/chạm/gõ phím đầu tiên),
 * rời trang thì lưu vị trí rồi dừng, vào lại thì phát tiếp. `toggle` bật/tắt trong lượt xem hiện tại.
 * @ears .sdd/features/showroom-3d/SPEC.md#REQ-F20
 */
export function useShowroomMusic(hostRef) {
  const playerRef = useRef(null)
  const userPaused = useRef(false)
  const [status, setStatus] = useState({ playing: false, failed: false })

  const savePosition = useCallback(() => {
    const p = playerRef.current
    if (typeof p?.getCurrentTime !== 'function') return
    saveMusicPosition(SHOWROOM_MUSIC.videoId, p.getCurrentTime(), p.getDuration?.() ?? 0)
  }, [])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    let cancelled = false
    const mount = document.createElement('div')
    host.appendChild(mount)
    const handlers = {
      onState: (playing) => setStatus((s) => ({ ...s, playing })),
      onFail: () => setStatus({ playing: false, failed: true }),
    }
    loadYouTubeApi()
      .then((YT) => { if (!cancelled) playerRef.current = createPlayer(YT, mount, readMusicPosition(SHOWROOM_MUSIC.videoId), handlers) })
      .catch(() => { if (!cancelled) handlers.onFail() })
    // trình duyệt chặn tự phát có tiếng: phát ngay ở lần tương tác đầu tiên (trừ khi người xem đã tắt)
    const onGesture = () => {
      const p = playerRef.current
      if (!userPaused.current && p?.getPlayerState && p.getPlayerState() !== PLAYING) p.playVideo()
    }
    GESTURES.forEach((g) => window.addEventListener(g, onGesture, { passive: true }))
    const timer = setInterval(savePosition, SAVE_EVERY_MS)
    window.addEventListener('pagehide', savePosition)
    return () => {
      cancelled = true
      clearInterval(timer)
      GESTURES.forEach((g) => window.removeEventListener(g, onGesture))
      window.removeEventListener('pagehide', savePosition)
      savePosition()
      playerRef.current?.destroy?.()
      playerRef.current = null
      mount.remove()
    }
  }, [hostRef, savePosition])

  const toggle = useCallback(() => {
    const p = playerRef.current
    if (!p?.getPlayerState) return
    if (p.getPlayerState() === PLAYING) {
      userPaused.current = true
      p.pauseVideo()
    } else {
      userPaused.current = false
      p.playVideo()
    }
  }, [])

  return { ...status, toggle }
}

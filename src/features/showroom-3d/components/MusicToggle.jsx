import styles from '../showroom.module.css'

/**
 * Nút "Nhạc" trên thanh trên cùng: bật / tắt nhạc nền trong lượt xem hiện tại.
 * @ears .sdd/features/showroom-3d/SPEC.md#REQ-F20
 */
export default function MusicToggle({ music }) {
  if (!music || music.failed) return null
  return (
    <button
      type="button"
      className={styles.realism}
      aria-pressed={music.playing}
      onClick={music.toggle}
      title={music.playing ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
    >
      <span className={music.playing ? styles.dotOn : styles.dotOff} />
      {music.playing ? 'Nhạc: bật' : 'Nhạc: tắt'}
    </button>
  )
}

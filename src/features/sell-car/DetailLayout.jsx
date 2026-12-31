import { useEffect, useRef } from 'react'
import styles from './DetailLayout.module.css'

/**
 * Cột chính khoảng 2/3 và cột phụ 1/3; hẹp hơn thì xếp một cột, cột chính trước. Cột phụ đứng yên khi cuộn;
 * cột cao hơn màn hình thì dừng khi đáy cột vừa hiện hết, để không phải cuộn riêng.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F123
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F124
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F126
 */
export default function DetailLayout({ children, side }) {
  const aside = useRef(null)
  useEffect(() => {
    const element = aside.current
    const observer = new ResizeObserver(() => element.style.setProperty('--side-height', `${element.offsetHeight}px`))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <div className={styles.frame}>
      <div className={styles.columns}>
        <div className={styles.main}>{children}</div>
        <aside ref={aside} className={styles.side}>{side}</aside>
      </div>
    </div>
  )
}

import { Tag } from 'antd'
import { byConcern, isConcern, levelOf, scoreText, summarize, verdictOf } from './scoreRules'
import shared from './SellCar.module.css'
import styles from './Score.module.css'

export function ScoreTag({ item }) {
  const { label, tone } = verdictOf(item)
  return <Tag className={shared.status} data-status={tone}>{label}</Tag>
}

/** Điểm trung bình tính ngay từ các mục đang có. @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F113 */
export default function ScoreSummary({ items, title = 'Điểm trung bình' }) {
  const { average, scored, needsVisit, total } = summarize(items)
  // Kết quả gửi trước khi có điểm: không có gì để tính trung bình.
  if (average === null && !needsVisit && items.some(({ result }) => result)) return null
  const level = average !== null && levelOf(average)
  return (
    <div className={styles.summary} role="status">
      <span className={styles.average} data-tone={level?.tone}>{average === null ? '–' : scoreText(average)}<small>/10</small></span>
      <div>
        <strong>{title}{level && `: ${level.label}`}</strong>
        <p>Đã chấm {scored}/{total} bộ phận{needsVisit > 0 && `, ${needsVisit} bộ phận cần xem trực tiếp`}.</p>
      </div>
    </div>
  )
}

/** Điểm và ghi chú từng bộ phận, bộ phận cần chú ý nằm đầu. @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F113 */
export function ScoreList({ items }) {
  return (
    <ul className={styles.list}>
      {byConcern(items).map((item) => (
        <li key={item.id} data-concern={isConcern(item)}>
          <div className={styles.row}><span>{item.label}</span><ScoreTag item={item} /></div>
          {item.note && <p>{item.note}</p>}
        </li>
      ))}
    </ul>
  )
}

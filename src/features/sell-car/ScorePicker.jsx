import { Radio } from 'antd'
import { NEEDS_VISIT, SCORES, verdictOf } from './scoreRules'
import styles from './Score.module.css'

const VISIT_OPTION = { value: NEEDS_VISIT, label: 'Cần xem trực tiếp' }

/**
 * Chấm một bộ phận bằng một lần bấm. `allowVisit` chỉ dùng ở lần 1, khi ảnh chưa đủ rõ để chấm.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F112
 */
export default function ScorePicker({ label, value, allowVisit = false, disabled, onChange }) {
  const { score, result } = value
  const verdict = verdictOf({ score, result })
  const options = [...SCORES.map((item) => ({ value: item, label: String(item) })), ...(allowVisit ? [VISIT_OPTION] : [])]
  const pick = (next) => onChange(next === NEEDS_VISIT ? { score: null, result: next } : { score: next, ...(allowVisit && { result: null }) })
  return (
    <div className={styles.picker}>
      <Radio.Group className={styles.scores} optionType="button" options={options} data-tone={verdict.tone} aria-label={`Điểm: ${label}`}
        value={score ?? result} disabled={disabled} onChange={(event) => pick(event.target.value)} />
      <small className={styles.level} data-tone={verdict.tone} role="status">{verdict.tone ? verdict.label : 'Chưa chấm. 1 là kém nhất, 10 là tốt nhất.'}</small>
    </div>
  )
}

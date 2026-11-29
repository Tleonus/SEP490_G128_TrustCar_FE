import { Button, Tag } from 'antd'
import { CheckCircleOutlined, RightOutlined } from '@ant-design/icons'
import { groupViolationCounts } from '../utils/inspectionValidation'
import styles from '../styles/InspectionDetailPage.module.css'

const PREVIEW_LIMIT = 8

export default function SubmitReadiness({ violations = [], checklist = [], onJump, expanded, onToggleExpanded }) {
  const counts = groupViolationCounts(violations)
  const visible = expanded ? violations : violations.slice(0, PREVIEW_LIMIT)
  const ready = violations.length === 0

  return (
    <section className={styles.card} aria-labelledby="readiness-title">
      <header className={styles.cardHead}>
        <h2 id="readiness-title" className={styles.cardTitle}>Kiểm tra trước khi nộp</h2>
        <span className={ready ? styles.badgeOk : styles.badgeWarn}>
          {ready && <CheckCircleOutlined />}
          {ready ? 'Sẵn sàng nộp' : violations.length + ' mục cần kiểm tra'}
        </span>
      </header>
      {ready ? <p className={styles.cardDesc}>Sau khi nộp, biên bản được khóa để quản trị viên duyệt.</p> : (
        <>
          <div className={styles.criteriaRow}>
            {checklist.filter(({ key }) => counts[key]).map(({ key, label }) => (
              <button type="button" key={key} className={styles.criteriaChip} onClick={() => onJump(key)}>
                <span className={styles.criteriaChipLabel}>{label}</span><Tag color="warning">{counts[key]}</Tag>
              </button>
            ))}
          </div>
          <ul className={styles.violationList}>
            {visible.map((issue, index) => (
              <li key={index} className={styles.violationItem}>
                <span>{issue.message}</span>
                {issue.groupKey && <Button type="link" size="small" onClick={() => onJump(issue.groupKey)}>Xem <RightOutlined /></Button>}
              </li>
            ))}
          </ul>
          {violations.length > PREVIEW_LIMIT && (
            <Button type="link" size="small" onClick={onToggleExpanded}>
              {expanded ? 'Thu gọn' : 'Xem thêm ' + (violations.length - PREVIEW_LIMIT) + ' mục'}
            </Button>
          )}
        </>
      )}
    </section>
  )
}

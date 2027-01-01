import { HistoryOutlined } from '@ant-design/icons'
import { Steps } from 'antd'
import { ROLE_LABELS } from '../../constants/roles'
import { Section, Timestamp } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import { historyNote, historyTitle, milestones } from './purchaseRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F05 */
export function PurchaseSteps({ request }) {
  const { current, cancelled, titles } = milestones(request)
  return <Steps className={styles.steps} size="small" responsive current={current} status={cancelled ? 'error' : 'process'} items={titles.map((title) => ({ title }))} />
}

function actor({ by, actorName, actorRole }) {
  if (by) return by === 'CUSTOMER' ? 'Bạn' : 'Showroom'
  return [actorName, ROLE_LABELS[actorRole]].filter(Boolean).join(' · ') || 'Hệ thống'
}

/** Lịch sử của đơn, mới nhất trước. Bản của nhân viên có thêm tên người làm. */
export function PurchaseHistory({ history }) {
  return (
    <Section title="Lịch sử đơn" icon={<HistoryOutlined />}>
      <ol className={sell.history}>
        {history.toReversed().map((entry, index) => {
          const note = historyNote(entry)
          return (
            <li key={`${entry.at}-${index}`}>
              <strong>{historyTitle(entry)}{entry.assigneeName && `: ${entry.assigneeName}`}</strong>
              <span>{actor(entry)} · <Timestamp value={entry.at} /></span>
              {entry.toTime && <span>Giờ mới: {formatVisit(entry.toTime)}</span>}
              {note && <span className={sell.longText}>{note}</span>}
            </li>
          )
        })}
      </ol>
    </Section>
  )
}

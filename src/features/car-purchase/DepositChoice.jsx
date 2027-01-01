import { useState } from 'react'
import { Alert, Button } from 'antd'
import { SafetyOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import { Section } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import DepositPolicy from './DepositPolicy'
import { isTooFarForDeposit } from './policyRules'
import { customerActions } from './purchaseRules'
import styles from './CarPurchase.module.css'

const RISK = 'Xe có thể được khách khác đặt cọc trước.'

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F22 */
function TooFar({ policy, showroom }) {
  return (
    <Alert showIcon type="info" title="Lịch xem xe còn xa nên showroom chưa nhận cọc"
      description={`Showroom chỉ nhận cọc khi giờ hẹn trong 7 ngày tới, còn lịch của bạn là ${formatVisit(policy.visitAt)}. Muốn cọc giữ xe, hãy gọi showroom để đổi sang giờ sớm hơn.`}
      action={showroom?.phone && <Button size="small" href={`tel:${showroom.phone.replace(/\s/g, '')}`}>Gọi showroom</Button>} />
  )
}

/**
 * Hai lựa chọn ngang nhau: cọc giữ xe, hoặc đến xem không cọc. Khách đã chọn không cọc vẫn đổi ý được trước giờ hẹn.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F06
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F22
 */
export default function DepositChoice({ request, vnpay, busy, now, onSkip, onAccept }) {
  const [reading, setReading] = useState(false)
  const { policy, showroom } = request
  const { choose, deposit } = customerActions(request)
  if (!choose && !deposit) return null
  const tooFar = deposit && isTooFarForDeposit(policy, now)
  const canRead = deposit && !tooFar
  if (reading && canRead) {
    return (
      <Section title="Chính sách cọc giữ xe" icon={<SafetyOutlined />} description="Hãy đọc kỹ trước khi đồng ý.">
        <DepositPolicy policy={policy} vnpay={vnpay} busy={busy} now={now} onAccept={onAccept} onBack={() => setReading(false)} />
      </Section>
    )
  }
  const offer = policy && `Cọc từ ${formatPrice(policy.minAmountVnd)}. Xe được giữ cho bạn đến ${formatVisit(policy.paidHoldUntil)}.`
  if (!choose) {
    return (
      <Section title="Muốn giữ xe trước khi đến xem?" icon={<SafetyOutlined />} description={RISK}>
        {tooFar ? <TooFar policy={policy} showroom={showroom} /> : <div className={styles.stack}>
          <p>{offer}</p>
          <div className={styles.actionRow}><Button size="large" disabled={busy} onClick={() => setReading(true)}>Xem chính sách cọc</Button></div>
        </div>}
      </Section>
    )
  }
  return (
    <Section title="Bạn muốn cọc giữ xe không?" icon={<SafetyOutlined />}>
      <div className={styles.stack}>
        {tooFar && <TooFar policy={policy} showroom={showroom} />}
        <div className={styles.choices}>
          <div className={styles.choice}>
            <h3>Cọc giữ xe</h3>
            <p>{offer ?? 'Hiện chưa nhận cọc được cho lịch này.'}</p>
            <Button size="large" block disabled={busy || !canRead} onClick={() => setReading(true)}>Xem chính sách cọc</Button>
          </div>
          <div className={styles.choice}>
            <h3>Đến xem, không cọc</h3>
            <p>Bạn đến đúng giờ hẹn và chưa phải trả tiền. {RISK}</p>
            <Button size="large" block loading={busy} onClick={onSkip}>Đến xem, không cọc</Button>
          </div>
        </div>
      </div>
    </Section>
  )
}

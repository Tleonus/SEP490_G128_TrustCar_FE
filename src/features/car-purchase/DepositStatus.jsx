import { Alert, Button } from 'antd'
import { WalletOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import CountdownTimer from '../deposits/components/CountdownTimer'
import PaymentInstructions from '../deposits/components/PaymentInstructions'
import { Section } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import { AcceptedPolicy } from './DepositPolicy'
import { depositMethodLabel } from './policyRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

/**
 * Cọc đang chờ trả: hạn trả và nút trả tiếp qua VNPay, hoặc hướng dẫn chuyển khoản.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F09
 */
function PendingDeposit({ request, vnpay, busy, onPay, onExpire }) {
  const { deposit, policy, showroom } = request
  const online = deposit.paymentProvider === 'VNPAY'
  const byGateway = online && vnpay.enabled
  const hotline = showroom?.phone ? { href: `tel:${showroom.phone.replace(/\s/g, '')}`, display: showroom.phone } : null
  return (
    <Section title="Trả tiền cọc" icon={<WalletOutlined />} description={`Hãy trả trước ${formatVisit(deposit.expiresAt)}.`}>
      <div className={styles.stack}>
        <CountdownTimer expiresAt={deposit.expiresAt} onExpire={onExpire} label="Thời gian còn lại để trả cọc" />
        <dl className={sell.definitionGrid}>
          <div><dt>Số tiền cọc</dt><dd>{formatPrice(deposit.depositAmount)}</dd></div>
          <div><dt>Cách trả</dt><dd>{depositMethodLabel(deposit.paymentProvider)}</dd></div>
        </dl>
        {byGateway && <div className={styles.actionRow}><Button type="primary" size="large" loading={busy} onClick={onPay}>Trả tiếp qua VNPay</Button></div>}
        {online && !vnpay.enabled && <Alert showIcon type="warning" title="Cổng VNPay đang tạm tắt. Bạn có thể chuyển khoản theo hướng dẫn dưới đây." />}
        {!byGateway && <PaymentInstructions instructions={deposit.paymentInstructions} hotline={hotline} />}
        <AcceptedPolicy policy={policy} />
      </div>
    </Section>
  )
}

/** @ears .sdd/features/car-purchase/SPEC.md#REQ-F10 */
function PaidDeposit({ request, now }) {
  const { deposit, refundableUntil, policy } = request
  const refundable = refundableUntil && Date.parse(refundableUntil) > now
  return (
    <Section title="Tiền cọc" icon={<WalletOutlined />} description="Showroom đã nhận tiền cọc và đang giữ xe cho bạn.">
      <div className={styles.stack}>
        <dl className={sell.definitionGrid}>
          <div><dt>Đã cọc</dt><dd>{formatPrice(deposit.depositAmount)}</dd></div>
          <div><dt>Giữ xe đến</dt><dd>{formatVisit(deposit.expiresAt)}</dd></div>
          {refundableUntil && <div><dt>Báo hủy được hoàn cọc trước</dt><dd>{formatVisit(refundableUntil)}</dd></div>}
        </dl>
        {!refundable && refundableUntil && <p className={styles.hint}>Đã qua mốc được hoàn cọc khi báo hủy. Các trường hợp hoàn cọc khác vẫn theo chính sách bạn đã đồng ý.</p>}
        <AcceptedPolicy policy={policy} />
      </div>
    </Section>
  )
}

function ClosedDeposit({ request }) {
  const refunded = request.depositState === 'REFUNDED'
  return (
    <Section title="Tiền cọc" icon={<WalletOutlined />}>
      <Alert showIcon type={refunded ? 'success' : 'warning'}
        title={refunded ? 'Showroom đã hoàn tiền cọc' : 'Tiền cọc đang chờ hoàn'}
        description={request.deposit && `${formatPrice(refunded ? request.deposit.refundAmount : request.deposit.depositAmount)}, mã đặt cọc ${request.deposit.depositCode}.`} />
    </Section>
  )
}

export default function DepositStatus(props) {
  const { deposit, depositState } = props.request
  if (!deposit || !depositState) return null
  if (depositState === 'PENDING') return <PendingDeposit {...props} />
  return depositState === 'PAID' ? <PaidDeposit {...props} /> : <ClosedDeposit {...props} />
}

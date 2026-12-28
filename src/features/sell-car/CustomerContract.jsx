import { FileProtectOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import { formatDay } from './contractRules'
import ContractTerms from './ContractTerms'
import { Section } from './SellCarCommon'
import styles from './Contract.module.css'
import shared from './SellCar.module.css'

const MAIN_TERMS = ['minPriceVnd', 'feeVnd', 'payableVnd', 'durationDays', 'location', 'plate', 'extraTerms']

/**
 * Điều khoản đã duyệt và khoản tiền đã ghi nhận. Trước khi duyệt, backend không gửi gì về hợp đồng.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F55
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F56
 */
export default function CustomerContract({ contract, status }) {
  const { terms, signedOn, payment } = contract
  return (
    <Section title="Hợp đồng ký gửi" icon={<FileProtectOutlined />}
      description={signedOn ? `Đã ký ngày ${formatDay(signedOn)}` : 'Đây là các điều khoản chính. Bản đầy đủ được ký trên giấy tại showroom.'}>
      <div className={shared.stack}>
        <ContractTerms terms={terms} names={MAIN_TERMS} />
        <p>Showroom không bán dưới giá tối thiểu nếu bạn chưa đồng ý. Khoản nộp khi ký được trừ vào phí ký gửi.</p>
        {status === 'CONTRACT_APPROVED' && <p>Khi đến ký, bạn mang theo CCCD, giấy đăng ký xe và chuẩn bị khoản phải nộp {formatPrice(terms.payableVnd)}.</p>}
        {payment && <div>
          <h3 className={styles.subtitle}>Showroom đã nhận</h3>
          <p className={styles.amount}>{formatPrice(payment.amountVnd)}</p>
          <p>Ngày nhận {formatDay(payment.receivedOn)}.</p>
        </div>}
      </div>
    </Section>
  )
}

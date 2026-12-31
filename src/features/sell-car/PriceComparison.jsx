import { formatPrice } from '../../utils/format'
import { priceGap, quotePrice } from './sellRequestRules'
import { scoreText } from './scoreRules'
import styles from './Score.module.css'

function gapText(gap) {
  if (!gap) return null
  if (gap.differenceVnd === 0) return 'Hai giá bằng nhau.'
  return `Giá showroom ${gap.differenceVnd > 0 ? 'cao hơn' : 'thấp hơn'} ${formatPrice(Math.abs(gap.differenceVnd))} (${scoreText(gap.percent)}%).`
}

/**
 * Hai giá cạnh nhau và mức chênh. Nhãn đổi theo người xem.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F111
 */
export default function PriceComparison({ desiredPriceVnd, quote, showroomLabel = 'Giá showroom mong muốn', customerLabel = 'Giá bạn mong muốn' }) {
  const text = gapText(priceGap(desiredPriceVnd, quote.priceVnd))
  return (
    <div className={styles.prices}>
      <dl>
        <div data-main="true"><dt>{showroomLabel}</dt><dd>{quotePrice(quote)}</dd></div>
        <div><dt>{customerLabel}</dt><dd>{desiredPriceVnd == null ? 'Chưa nhập' : formatPrice(desiredPriceVnd)}</dd></div>
      </dl>
      {text && <p>{text}</p>}
    </div>
  )
}

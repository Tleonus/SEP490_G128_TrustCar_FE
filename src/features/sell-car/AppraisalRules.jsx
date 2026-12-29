import { InfoCircleOutlined } from '@ant-design/icons'
import { formatVisit } from './visitTime'
import { Section } from './SellCarCommon'
import styles from './SellWizard.module.css'

/**
 * Quy tắc thẩm định lần 1 cho khách đọc trước khi gửi và khi đang chờ kết quả.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F110
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F119
 */
export default function AppraisalRules({ dueAt }) {
  return (
    <Section title="Quy tắc thẩm định lần 1" icon={<InfoCircleOutlined />}>
      <ul className={styles.rules}>
        <li>Showroom trả kết quả trong <strong>2–3 ngày làm việc</strong>{dueAt && <>, chậm nhất <strong>{formatVisit(dueAt)}</strong></>}.</li>
        <li>Bạn sửa được hồ sơ cho tới khi showroom tiếp nhận.</li>
        <li>Lần 1 đánh giá qua ảnh bạn gửi. Ảnh mờ hoặc khuất thì mục đó ghi &quot;Cần xem trực tiếp&quot;.</li>
        <li>Giá lần 1 là giá tham khảo. Giá mua được chốt sau khi xem xe tại showroom.</li>
        <li>Nếu chưa đồng ý với kết quả, bạn được yêu cầu thẩm định lại tối đa 2 lần mỗi hồ sơ, kèm lý do.</li>
      </ul>
    </Section>
  )
}

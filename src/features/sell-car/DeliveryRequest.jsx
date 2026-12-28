import { IdcardOutlined } from '@ant-design/icons'
import { formatDay } from './contractRules'
import { Section } from './SellCarCommon'
import { vehicleFacts, vehicleTitle } from './sellRequestRules'
import styles from './SellCar.module.css'

/**
 * Nhân viên giao nhận chỉ cần biết xe nào và của ai. Backend không gửi giá và tiền cho vai trò này.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F58
 */
export default function DeliveryRequest({ request }) {
  const { vehicle, customerName, contactPhone, signedOn } = request
  return (
    <Section title={vehicleTitle(vehicle)} icon={<IdcardOutlined />} description={vehicleFacts(vehicle)}>
      <dl className={styles.definitionGrid}>
        <div><dt>Chủ xe</dt><dd>{customerName}</dd></div>
        <div><dt>Số điện thoại</dt><dd><a href={`tel:${contactPhone}`}>{contactPhone}</a></dd></div>
        <div><dt>Màu xe</dt><dd>{vehicle.color}</dd></div>
        <div><dt>Ngày ký hợp đồng</dt><dd>{formatDay(signedOn)}</dd></div>
      </dl>
    </Section>
  )
}

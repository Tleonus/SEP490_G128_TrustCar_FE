import { useState } from 'react'
import { Alert, Button, Modal } from 'antd'
import { formatPrice } from '../../utils/format'
import { contractChanges, locationLabel } from './contractRules'
import ContractTerms from './ContractTerms'
import { Timestamp } from './SellCarCommon'
import styles from './Contract.module.css'
import shared from './SellCar.module.css'

/**
 * Manager xem và quyết định; người khác thấy đang chờ. Người gửi thấy nút duyệt bị khóa kèm lý do.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F48
 */
export default function ContractReview({ contract, waiting, can, busy, disabled, onApprove, onReject }) {
  const [confirming, setConfirming] = useState(false)
  const { versions } = contract
  const latest = versions.at(-1)
  const changes = contractChanges(versions)
  return (
    <div>
      <div className={shared.stack}>
        {waiting && !can.decide && <Alert showIcon type="info" title="Đang chờ Manager duyệt hợp đồng." />}
        {can.decide && !can.approve && <Alert showIcon type="info" title="Bạn đã gửi bản này nên không tự duyệt được. Cần Manager khác duyệt." />}
        <p>Bản {latest.version}, {latest.submittedBy?.name || 'nhân viên'} gửi lúc <Timestamp value={latest.submittedAt} />.</p>
        {versions.length > 1 && <div>
          <h3 className={styles.subtitle}>Thay đổi so với bản {versions.at(-2).version}</h3>
          {changes.length ? <ul className={styles.changes}>
            {changes.map(({ name, label, before, after }) => <li key={name}>{label}: <del>{before}</del> <span aria-hidden="true">→</span> <ins>{after}</ins></li>)}
          </ul> : <p>Không có điều khoản nào thay đổi.</p>}
        </div>}
        <ContractTerms terms={latest.terms} />
      </div>
      {can.decide && <div className={shared.actions}>
        <Button danger disabled={disabled} onClick={onReject}>Trả lại để sửa</Button>
        <div className={shared.endActions}>
          <Button type="primary" loading={busy === 'approveContract'} disabled={(disabled && busy !== 'approveContract') || !can.approve}
            onClick={() => setConfirming(true)}>Duyệt hợp đồng</Button>
        </div>
      </div>}
      <Modal open={confirming} title="Duyệt hợp đồng ký gửi này?" okText="Duyệt hợp đồng" cancelText="Xem lại"
        onCancel={() => setConfirming(false)} onOk={() => { setConfirming(false); onApprove() }}>
        <p>Giá bán tối thiểu <strong>{formatPrice(latest.terms.minPriceVnd)}</strong>, phí <strong>{formatPrice(latest.terms.feeVnd)}</strong>, {locationLabel(latest.terms.location).toLowerCase()}.</p>
        <p>Khách sẽ thấy các điều khoản và nhận email mời đến ký.</p>
      </Modal>
    </div>
  )
}

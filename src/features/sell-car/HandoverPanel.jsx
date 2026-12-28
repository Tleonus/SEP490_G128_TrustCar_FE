import { Alert, Button } from 'antd'
import { CarOutlined, UserSwitchOutlined } from '@ant-design/icons'
import HandoverEditor from './HandoverEditor'
import HandoverReview from './HandoverReview'
import { Section } from './SellCarCommon'
import { handoverApi } from './sellRequestApi'
import styles from './SellCar.module.css'

export const HANDOVER_SAVED = 'Đã lưu nháp biên bản nhận xe.'

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F59 */
function NobodyYet({ can, busy, disabled, onClaim }) {
  if (!can.claim) return <p>Chưa có nhân viên giao nhận nào nhận việc này.</p>
  return (
    <div className={styles.stack}>
      <p>Người nhận sẽ kiểm tra xe tại showroom, lập biên bản, ký với khách rồi gửi Manager duyệt.</p>
      <div><Button size="large" type="primary" loading={busy === 'claimHandover'} disabled={disabled && busy !== 'claimHandover'} onClick={onClaim}>Nhận việc nhận xe</Button></div>
    </div>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F65 */
function Drafting({ request, can, busy, disabled, run, onSaved, onConflict, onFailure }) {
  const { id, handover } = request
  const latest = handover.versions.at(-1)
  const returned = latest?.status === 'REJECTED' && <Alert showIcon type="warning" title="Manager trả lại biên bản. Sửa, in và ký lại rồi gửi lại." description={latest.reason} />
  if (!can.edit) return <div className={styles.stack}>{returned}<p>Người nhận xe đang lập biên bản.</p></div>
  return (
    <div className={styles.stack}>
      {returned}
      <HandoverEditor key={handover.versions.length} request={request} busy={busy} disabled={disabled} onSaved={onSaved} onConflict={onConflict} onFailure={onFailure}
        onSave={(command) => run('saveHandover', () => handoverApi.save(id, command), HANDOVER_SAVED)}
        onSubmit={(command) => run('submitHandover', () => handoverApi.submit(id, command), 'Đã gửi Manager duyệt biên bản.')} />
    </div>
  )
}

function Body(props) {
  const { request, can, busy, disabled, run, onOpen, onConflict, onFailure } = props
  const { id, version, status, handover, handoverHandler } = request
  if (!handoverHandler) {
    return <NobodyYet can={can} busy={busy} disabled={disabled}
      onClaim={() => run('claimHandover', () => handoverApi.claim(id, { version }), 'Bạn đã nhận việc nhận xe này.')} />
  }
  if (!handover) return <p>Chỉ nhân viên giao nhận, người phụ trách hợp đồng và Manager xem được biên bản.</p>
  if (status === 'AWAITING_HANDOVER') return <Drafting {...props} />
  if (!handover.versions.length) return <p>Chưa có biên bản nào được gửi duyệt.</p>
  return <HandoverReview request={request} can={can} busy={busy} disabled={disabled} onConflict={onConflict} onFailure={onFailure}
    onReject={() => onOpen('rejectHandover')}
    onApprove={() => run('approveHandover', () => handoverApi.approve(id, { version }), 'Đã duyệt nhận xe. Khách sẽ nhận email.')} />
}

/**
 * Khối nhận xe trong hồ sơ; bước nào hiện là do trạng thái và vai trò quyết định.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F59
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F68
 */
export default function HandoverPanel(props) {
  const { request, can, disabled, onOpen } = props
  const { handoverHandler } = request
  return (
    <Section title="Nhận xe ký gửi" icon={<CarOutlined />} description={handoverHandler ? `Người nhận xe: ${handoverHandler.name || 'Chưa có tên'}` : undefined}>
      <Body {...props} />
      {can.reassign && <div className={styles.actions}>
        <span /><Button icon={<UserSwitchOutlined />} disabled={disabled} onClick={() => onOpen('reassignHandover')}>{handoverHandler ? 'Giao lại việc nhận xe' : 'Giao việc nhận xe'}</Button>
      </div>}
    </Section>
  )
}

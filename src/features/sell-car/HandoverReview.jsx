import { useState } from 'react'
import { Alert, Button, Modal, Tag } from 'antd'
import { HANDOVER_FIELDS, handoverText } from './handoverRules'
import { HandoverGallery, HandoverPages } from './HandoverPhotos'
import { HandoverPrintButton } from './HandoverSigning'
import { Timestamp } from './SellCarCommon'
import { handoverApi } from './sellRequestApi'
import styles from './Handover.module.css'
import contract from './Contract.module.css'
import shared from './SellCar.module.css'

const RESULTS = {
  MATCH: { label: 'Khớp', tone: 'pass' }, MISMATCH: { label: 'Khác', tone: 'fail' },
  MISSING: { label: 'Chưa có' }, LOWER: { label: 'Thấp hơn', tone: 'waiting' },
}

/** Nội dung biên bản, dùng cho cả nhân viên và khách. */
export function HandoverContent({ content }) {
  return (
    <dl className={contract.terms}>
      {HANDOVER_FIELDS.map(({ name, label, long }) => (
        <div key={name} className={long ? contract.wide : undefined}><dt>{label}</dt><dd>{handoverText(name, content[name])}</dd></div>
      ))}
    </dl>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F66 */
function Comparison({ rows }) {
  return (
    <table className={styles.comparison}>
      <caption>So với hợp đồng</caption>
      <thead><tr><th scope="col">Mục</th><th scope="col">Hợp đồng</th><th scope="col">Trên xe</th><th scope="col">Kết quả</th></tr></thead>
      <tbody>
        {rows.map((row) => {
          const { label, tone } = RESULTS[row.result] ?? {}
          return (
            <tr key={row.field}>
              <th scope="row">{HANDOVER_FIELDS.find(({ name }) => name === row.field)?.label}</th>
              <td>{handoverText(row.field, row.contract)}</td><td>{handoverText(row.field, row.handover)}</td>
              <td><Tag className={shared.status} data-status={tone}>{label}</Tag></td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/** Vì sao nút duyệt bị khóa, và lưu ý khi số km thấp hơn. */
function Notices({ can, comparison }) {
  if (!can.decide) return null
  return (
    <>
      {can.mismatch && <Alert showIcon type="error" title="Biên bản khác hợp đồng nên không duyệt được"
        description="Trả lại nếu nhập sai. Nếu xe thật sự khác hợp đồng, không nhận xe này và làm lại hợp đồng." />}
      {can.ownRecord && <Alert showIcon type="info" title="Bạn đã gửi biên bản này nên không tự duyệt được. Cần Manager khác duyệt." />}
      {comparison.some(({ result }) => result === 'LOWER') && <Alert showIcon type="warning" title="Số km trên xe thấp hơn hợp đồng. Xem ảnh đồng hồ trước khi duyệt." />}
    </>
  )
}

/**
 * Biên bản đã gửi: Manager so sánh và quyết định, người khác chỉ xem.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F66
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F67
 */
export default function HandoverReview({ request, can, busy, disabled, onApprove, onReject, onConflict, onFailure }) {
  const [confirming, setConfirming] = useState(false)
  const { id, status, handover } = request
  const latest = handover.versions.at(-1)
  return (
    <div>
      <div className={shared.stack}>
        {status === 'HANDOVER_REVIEW' && !can.decide && <Alert showIcon type="info" title="Đang chờ Manager duyệt biên bản." />}
        <Notices can={can} comparison={handover.comparison} />
        <p>Bản {latest.version}, {latest.submittedBy?.name || 'nhân viên'} gửi lúc <Timestamp value={latest.submittedAt} />
          {latest.status === 'APPROVED' && <>, {latest.decidedBy?.name || 'Manager'} duyệt lúc <Timestamp value={latest.decidedAt} /></>}.</p>
        <Comparison rows={handover.comparison} />
        <HandoverContent content={latest.content} />
        <div><h3 className={contract.subtitle}>Ảnh xe khi nhận</h3><HandoverGallery requestId={id} photos={latest.photos} read={handoverApi.readPhoto} /></div>
        <div className={contract.pages}><h3 className={contract.subtitle}>Bản đã ký</h3><HandoverPages requestId={id} pages={latest.pages} /></div>
        {can.print && <div><HandoverPrintButton requestId={id} disabled={disabled} onConflict={onConflict} onFailure={onFailure} /></div>}
      </div>
      {can.decide && <div className={shared.actions}>
        <Button danger disabled={disabled} onClick={onReject}>Trả lại để sửa</Button>
        <div className={shared.endActions}>
          <Button type="primary" loading={busy === 'approveHandover'} disabled={(disabled && busy !== 'approveHandover') || !can.approve}
            onClick={() => setConfirming(true)}>Duyệt nhận xe</Button>
        </div>
      </div>}
      <Modal open={confirming} title="Duyệt biên bản nhận xe?" okText="Duyệt nhận xe" cancelText="Xem lại" onCancel={() => setConfirming(false)}
        onOk={() => { setConfirming(false); onApprove() }}>
        <p>Xe <strong>{latest.content.plate}</strong> sẽ được ghi là đang ở showroom và bắt đầu được ký gửi. Khách xem được biên bản, ảnh xe và nhận email.</p>
      </Modal>
    </div>
  )
}

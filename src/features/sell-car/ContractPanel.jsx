import { Alert, Button } from 'antd'
import { FileProtectOutlined, UserSwitchOutlined } from '@ant-design/icons'
import ContractEditor from './ContractEditor'
import ContractPayment, { PaymentList } from './ContractPayment'
import ContractPrint from './ContractPrint'
import ContractReview from './ContractReview'
import { formatDay } from './contractRules'
import ContractSigning, { ContractPages } from './ContractSigning'
import ContractTerms from './ContractTerms'
import PrintButton from './PrintButton'
import { Section } from './SellCarCommon'
import { contractApi } from './sellRequestApi'
import styles from './Contract.module.css'
import shared from './SellCar.module.css'

function NobodyYet({ can, busy, disabled, onClaim }) {
  if (!can.claim) return <p>Chưa có nhân viên bán hàng nào nhận làm hợp đồng.</p>
  return (
    <div className={shared.stack}>
      <p>Khách muốn ký gửi. Người nhận sẽ soạn hợp đồng, gửi Manager duyệt, ký với khách và ghi nhận tiền.</p>
      <div><Button type="primary" loading={busy === 'claimContract'} disabled={disabled && busy !== 'claimContract'} onClick={onClaim}>Nhận làm hợp đồng</Button></div>
    </div>
  )
}

/** Từ khi được duyệt: điều khoản đã chốt, bản ký và khoản tiền. */
function Approved({ request, can, busy, disabled, run, onOpen, onSaved, onConflict, onFailure }) {
  const { id, contract } = request
  const { signature, pages, payments, versions } = contract
  const latest = versions.at(-1)
  return (
    <div className={shared.stack}>
      <p>Bản {latest.version}{latest.decidedBy && <>, {latest.decidedBy.name || 'Manager'} đã duyệt</>}{signature && <>, ký ngày {formatDay(signature.signedOn)}</>}.</p>
      <ContractTerms terms={latest.terms} />
      {can.print && <div>
        <div className={shared.endActions}>
          {can.reopen && <Button disabled={disabled} onClick={() => onOpen('reopenContract')}>Mở lại để sửa</Button>}
          <PrintButton label="In hợp đồng" read={() => contractApi.readPrint(id)} disabled={disabled} onConflict={onConflict} onFailure={onFailure}>
            {(data, done) => <ContractPrint contract={data} onDone={done} />}
          </PrintButton>
        </div>
        <p className={styles.hint}>In 2 bản khổ A4. Trong cửa sổ in, tắt mục &quot;Đầu trang và chân trang&quot; để bản in không có địa chỉ trang web.</p>
      </div>}
      {can.sign && <ContractSigning key={latest.version} request={request} busy={busy} disabled={disabled} onSaved={onSaved} onConflict={onConflict}
        onSign={(command) => run('signContract', () => contractApi.sign(id, command), 'Đã xác nhận hợp đồng được ký.')} />}
      {signature && pages.length > 0 && <div className={styles.pages}>
        <h3 className={styles.subtitle}>Bản đã ký</h3>
        <ContractPages requestId={id} pages={pages} />
      </div>}
      {payments.length > 0 && <div className={shared.stack}><h3 className={styles.subtitle}>Khoản tiền khách nộp</h3><PaymentList payments={payments} /></div>}
      {can.pay && <ContractPayment request={request} busy={busy} disabled={disabled}
        onRecord={(command) => run('recordPayment', () => contractApi.recordPayment(id, command), 'Đã ghi nhận khoản tiền.')} />}
      {can.voidPayment && <div><Button danger disabled={disabled} onClick={() => onOpen('voidPayment')}>Hủy ghi nhận tiền</Button></div>}
    </div>
  )
}

function Body(props) {
  const { request, can, busy, disabled, run, onOpen } = props
  const { id, version, contract, contractHandler } = request
  if (!contractHandler) {
    return <NobodyYet can={can} busy={busy} disabled={disabled}
      onClaim={() => run('claimContract', () => contractApi.claim(id, { version }), 'Bạn đã nhận làm hợp đồng này.')} />
  }
  if (!can.read || !contract) return <p>Chỉ người phụ trách hợp đồng và Manager xem được điều khoản.</p>
  const latest = contract.versions.at(-1)
  if (can.edit) {
    return (
      <div className={shared.stack}>
        {latest?.reason && <Alert showIcon type="warning" title={latest.status === 'REJECTED' ? 'Manager trả lại hợp đồng' : 'Hợp đồng được mở lại để sửa'} description={latest.reason} />}
        <ContractEditor request={request} busy={busy} disabled={disabled}
          onSave={(command) => run('saveContract', () => contractApi.save(id, command), 'Đã lưu nháp hợp đồng.')}
          onSubmit={(command) => run('submitContract', () => contractApi.submit(id, command), 'Đã gửi Manager duyệt hợp đồng.')} />
      </div>
    )
  }
  if (!latest) return <p>Hồ sơ kết thúc trước khi có hợp đồng.</p>
  if (latest.status !== 'APPROVED') {
    return <ContractReview contract={contract} waiting={request.status === 'CONTRACT_REVIEW'} can={can} busy={busy} disabled={disabled} onReject={() => onOpen('rejectContract')}
      onApprove={() => run('approveContract', () => contractApi.approve(id, { version }), 'Đã duyệt hợp đồng. Khách sẽ nhận email.')} />
  }
  return <Approved {...props} />
}

/**
 * Khối hợp đồng trong hồ sơ; bước nào hiện là do trạng thái và vai trò quyết định.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F44
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F52
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F53
 */
export default function ContractPanel(props) {
  const { request, can, disabled, onOpen } = props
  const { contractHandler } = request
  return (
    <Section title="Hợp đồng ký gửi" icon={<FileProtectOutlined />} description={contractHandler ? `Phụ trách hợp đồng: ${contractHandler.name || 'Chưa có tên'}` : undefined}>
      <Body {...props} />
      {(can.reassign || can.stop) && <div className={shared.actions}>
        {can.stop ? <Button danger disabled={disabled} onClick={() => onOpen('stopContract')}>Dừng ký gửi</Button> : <span />}
        {can.reassign && <Button icon={<UserSwitchOutlined />} disabled={disabled} onClick={() => onOpen('reassignContract')}>Giao lại hợp đồng</Button>}
      </div>}
    </Section>
  )
}

import { useCallback, useRef, useState } from 'react'
import { Alert, Button, Input } from 'antd'
import { CameraOutlined, PrinterOutlined, WalletOutlined } from '@ant-design/icons'
import { formatPrice } from '../../utils/format'
import { confirmDepositPayment } from '../deposits/api/depositApi'
import { preparePhoto } from '../sell-car/photoFile'
import { PHOTO_TYPES, photoErrorText } from '../sell-car/photoRules'
import { PhotoGroup, PrivatePhoto } from '../sell-car/PrivatePhoto'
import { Field, PriceInput, Section } from '../sell-car/SellCarCommon'
import { formatVisit } from '../sell-car/visitTime'
import { amountError, isPastRefund, isTooFarForDeposit, signedSlips } from './policyRules'
import PolicySlipPrint from './PolicySlipPrint'
import { staffPurchaseApi } from './purchaseApi'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

const MAX_REFERENCE = 100

function Slip({ requestId, slip, number }) {
  const read = useCallback((options) => staffPurchaseApi.readPolicySlip(requestId, slip.id, options), [requestId, slip.id])
  return <PrivatePhoto read={read} label={`Phiếu đã ký ${number}`} />
}

export function SignedSlips({ requestId, slips }) {
  if (!slips.length) return null
  return (
    <PhotoGroup><ul className={`${styles.slips} ${styles.wide}`}>
      {slips.map((slip, index) => <li key={slip.id}><Slip requestId={requestId} slip={slip} number={index + 1} /></li>)}
    </ul></PhotoGroup>
  )
}

function SlipUpload({ request, busy, act }) {
  const picker = useRef(null)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState('')
  const slips = signedSlips(request)

  async function choose(event) {
    const [file] = event.target.files
    event.target.value = ''
    if (!file) return
    setSending(true)
    setProblem('')
    try {
      const photo = await preparePhoto(file)
      await act(() => staffPurchaseApi.addPolicySlip(request.id, { version: request.version, policyVersion: request.policy.version, file: photo }), 'Đã lưu ảnh phiếu đã ký.')
    } catch (failure) {
      setProblem(photoErrorText(failure))
    } finally {
      setSending(false)
    }
  }
  return (
    <>
      <SignedSlips requestId={request.id} slips={slips} />
      <Button icon={<CameraOutlined />} loading={sending} disabled={busy} onClick={() => picker.current.click()}>
        {slips.length ? 'Thêm ảnh phiếu' : 'Chụp hoặc chọn ảnh phiếu'}
      </Button>
      <input ref={picker} hidden type="file" accept={PHOTO_TYPES.join(',')} onChange={choose} aria-label="Ảnh phiếu chính sách đã ký" />
      {problem && <small className={sell.errorText} role="alert">{problem}</small>}
    </>
  )
}

/** Mã giao dịch ngân hàng, hoặc số phiếu thu khi khách trả tiền mặt. */
function ReferenceField({ value, missing, disabled, onChange }) {
  return (
    <Field id="deposit-reference" label="Mã giao dịch hoặc số phiếu thu" required error={missing ? 'Nhập mã giao dịch hoặc số phiếu thu.' : ''}>
      <Input id="deposit-reference" size="large" maxLength={MAX_REFERENCE} value={value} disabled={disabled} placeholder="VD: FT2631512345 hoặc PT-0012"
        status={missing ? 'error' : undefined} aria-invalid={missing} onChange={(event) => onChange(event.target.value)} />
    </Field>
  )
}

/**
 * Xác nhận đã nhận tiền cọc của lượt đang chờ trả. Backend ghi tiền xong thì tải lại đơn.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F20
 */
export function PaymentConfirmation({ request, busy, act }) {
  const [reference, setReference] = useState('')
  const [missing, setMissing] = useState(false)
  const { deposit } = request
  if (!deposit) return null

  async function confirm() {
    if (!reference.trim()) return setMissing(true)
    return act(async () => {
      await confirmDepositPayment(deposit.id, { paymentReference: reference.trim() })
      return staffPurchaseApi.get(request.id)
    }, 'Đã ghi nhận tiền cọc. Xe được giữ cho khách.')
  }
  return (
    <Section title="Khách đang chờ trả cọc" icon={<WalletOutlined />}
      description={`${formatPrice(deposit.depositAmount)}, mã đặt cọc ${deposit.depositCode}, hạn trả ${formatVisit(deposit.expiresAt)}.`}>
      <div className={styles.stack}>
        {deposit.paymentProvider === 'VNPAY' && <Alert showIcon type="info" title="Khách chọn trả qua VNPay nên hệ thống tự ghi nhận"
          description="Chỉ xác nhận ở đây khi khách đã trả bằng cách khác." />}
        <ReferenceField value={reference} missing={missing} disabled={busy} onChange={(value) => { setReference(value); setMissing(false) }} />
        <div className={styles.actionRow}><Button type="primary" size="large" loading={busy} onClick={confirm}>Xác nhận đã nhận tiền cọc</Button></div>
      </div>
    </Section>
  )
}

function MoneyStep({ request, busy, act }) {
  const { policy } = request
  const [amount, setAmount] = useState(policy.suggestedAmountVnd)
  const problem = amountError(amount, policy)
  const signed = signedSlips(request).length > 0
  const start = () => act(() => staffPurchaseApi.startDeposit(request.id, {
    version: request.version, policyVersion: policy.version, amountVnd: amount, paymentProvider: 'MANUAL',
  }), 'Xe đang được giữ. Nhận đủ tiền rồi xác nhận bên dưới.')
  return (
    <div className={`${styles.stack} ${styles.wide}`}>
      <Field id="staff-deposit-amount" label="Số tiền khách cọc" required error={problem}>
        <PriceInput id="staff-deposit-amount" value={amount} disabled={busy} invalid={Boolean(problem)} onChange={setAmount} />
      </Field>
      <div className={styles.actionRow}>
        <Button type="primary" size="large" loading={busy} disabled={!signed || Boolean(problem)} onClick={start}>Giữ xe và nhận tiền cọc</Button>
        {!signed && <span className={styles.hint}>Cần ảnh phiếu đã ký trước.</span>}
      </div>
    </div>
  )
}

/**
 * Khách cọc tại showroom: in phiếu, khách ký, chụp phiếu, rồi mới nhận tiền.
 * Chính sách đổi thì phiếu cũ không còn dùng được và phải in lại.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F20
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F22
 */
export default function StaffDepositRecorder({ request, busy, act, now }) {
  const [printing, setPrinting] = useState(false)
  const outdated = request.policySlips.length > 0 && signedSlips(request).length === 0
  return (
    <Section title="Khách cọc tại showroom" icon={<WalletOutlined />} description="Khách cũng có thể tự cọc trên trang đơn mua của mình.">
      {isTooFarForDeposit(request.policy, now) ? (
        <Alert showIcon type="info" title="Lịch xem xe còn xa nên chưa nhận cọc được"
          description="Chỉ nhận cọc khi giờ hẹn trong 7 ngày tới. Hãy bấm Đổi giờ hẹn để chọn giờ sớm hơn." />
      ) : (
        <ol className={styles.numbered}>
          <li>
            <h3 className={styles.subTitle}>1. In phiếu chính sách để khách đọc và ký</h3>
            {isPastRefund(request.policy, now) && <Alert showIcon type="warning" title="Giờ hẹn còn dưới 12 giờ nên khách báo hủy sẽ không được hoàn cọc. Hãy nói rõ với khách." />}
            {outdated && <Alert showIcon type="warning" title="Chính sách đã đổi sau khi khách ký. Hãy in phiếu mới để khách ký lại." />}
            <Button icon={<PrinterOutlined />} disabled={busy} onClick={() => setPrinting(true)}>In phiếu chính sách</Button>
          </li>
          <li>
            <h3 className={styles.subTitle}>2. Chụp phiếu đã ký</h3>
            <SlipUpload request={request} busy={busy} act={act} />
          </li>
          <li>
            <h3 className={styles.subTitle}>3. Nhận tiền cọc</h3>
            <MoneyStep key={request.policy.version} request={request} busy={busy} act={act} />
          </li>
        </ol>
      )}
      {printing && <PolicySlipPrint request={request} onDone={() => setPrinting(false)} />}
    </Section>
  )
}

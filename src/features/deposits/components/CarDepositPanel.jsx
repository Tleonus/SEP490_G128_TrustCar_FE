import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, Button, Popconfirm, Result, Skeleton, message } from 'antd'
import { CheckCircleFilled } from '@ant-design/icons'
import { CONTACT_INFO } from '../../../config/contactInfo'
import { useCarHoldStatus } from '../hooks/useCarHoldStatus'
import useVnpayPolicy from '../hooks/useVnpayPolicy'
import { cancelDeposit, createVnpayPaymentUrl } from '../api/depositApi'
import { CAR_STATE, DEPOSIT_PATHS, DEPOSIT_STATUS, PAYMENT_PROVIDER, PAYMENT_STATUS } from '../constants/depositConstants'
import { depositErrorMessage } from '../utils/depositErrors'
import { formatDateTime, formatVnd } from '../utils/depositFormat'
import CountdownTimer from './CountdownTimer'
import DepositButton from './DepositButton'
import PaymentInstructions from './PaymentInstructions'
import { CarStateBadge, DepositStatusBadge, PaymentStatusBadge } from './DepositStatusBadge'
import styles from '../styles/Deposit.module.css'

/**
 * Khối giữ xe: đồng hồ đếm ngược và trạng thái AVAILABLE / RESERVED / SOLD, lấy từ backend.
 * Cọc mới chỉ mở từ đơn mua xe, nên xe đang bán thì dẫn tới trang mua; lượt giữ cũ vẫn trả tiếp ở đây.
 *
 * Props: car (object xe đã có ở trang chi tiết – chỉ dùng để hiển thị) hoặc carKey.
 */
export default function CarDepositPanel({ car: carProp, carKey: carKeyProp }) {
  const carKey = carKeyProp || carProp?.vehicleCode || carProp?._id
  const navigate = useNavigate()
  const { status, loading, error, clockOffsetMs, refresh } = useCarHoldStatus(carKey)
  const vnpay = useVnpayPolicy()

  const [cancelling, setCancelling] = useState(false)
  const [payingVnpay, setPayingVnpay] = useState(false)
  const [notice, setNotice] = useState(null) // { type, title, text }

  const state = status?.state
  const hold = status?.hold
  const myDeposit = hold?.isMine ? hold.deposit : null

  const handleExpire = useCallback(async () => {
    const latest = await refresh()
    if (myDeposit && latest?.state === CAR_STATE.AVAILABLE) {
      setNotice({
        type: 'warning',
        title: 'Lượt giữ xe đã hết hạn',
        text: 'Bạn chưa hoàn tất thanh toán trong thời gian giữ xe nên xe đã được mở bán lại. Nếu đã chuyển tiền cọc, TrustCar sẽ liên hệ để hoàn cọc theo chính sách.',
      })
    }
  }, [refresh, myDeposit])

  /** KAN-99: xin BE ký URL VNPay rồi chuyển trình duyệt sang cổng thanh toán. */
  const openVnpayCheckout = useCallback(async (depositId) => {
    if (!depositId) return false
    try {
      const data = await createVnpayPaymentUrl(depositId)
      if (!data?.paymentUrl) throw new Error('Thiếu paymentUrl')
      window.location.assign(data.paymentUrl)
      return true
    } catch (err) {
      message.error(depositErrorMessage(err, 'Không tạo được liên kết thanh toán VNPay.'))
      return false
    }
  }, [])

  async function handleCancel() {
    if (!myDeposit) return
    setCancelling(true)
    try {
      await cancelDeposit(myDeposit.id)
      message.success('Đã hủy lượt giữ xe.')
      setNotice(null)
    } catch (err) {
      message.error(depositErrorMessage(err))
    } finally {
      setCancelling(false)
      refresh()
    }
  }

  async function handlePayVnpay(depositId) {
    setPayingVnpay(true)
    const opened = await openVnpayCheckout(depositId)
    if (!opened) await refresh()
    setPayingVnpay(false)
  }

  if (!carKey) return null
  if (loading && !status) return <div className={styles.panel}><Skeleton.Button active block size="large" /></div>
  if (error && !status) {
    // Không chặn trang chi tiết xe nếu module đặt cọc lỗi.
    return (
      <div className={styles.panel}>
        <Alert type="warning" showIcon title="Không tải được trạng thái giữ xe." action={<Button size="small" onClick={refresh}>Thử lại</Button>} />
      </div>
    )
  }
  if (!status || state === CAR_STATE.UNAVAILABLE) return null

  return (
    <div className={styles.panel}>
      <div className={styles.panelHead}>
        <span className={styles.panelTitle}>Đặt cọc giữ xe online</span>
        <CarStateBadge state={state} />
      </div>

      {notice && (
        <Alert
          type={notice.type}
          showIcon
          closable={{ onClose: () => setNotice(null) }}
          title={notice.title}
          description={notice.text}
          className={styles.panelAlert}
        />
      )}

      {state === CAR_STATE.AVAILABLE && (
        <>
          <p className={styles.panelText}>
            Gửi đơn mua để hẹn xem xe. Showroom xác nhận lịch xong thì bạn cọc giữ xe được từ {formatVnd(status.policy?.minAmount)}.
          </p>
          <Button type="primary" size="large" block onClick={() => navigate(`/xe/${encodeURIComponent(carKey)}/mua`)}>Mua xe này</Button>
        </>
      )}

      {state === CAR_STATE.RESERVED && myDeposit && (
        <div className={styles.mine}>
          <div className={styles.mineHead}>
            <CheckCircleFilled className={styles.successIcon} />
            <div>
              <strong>Bạn đang giữ xe này</strong>
              <div className={styles.muted}>
                Mã đặt cọc <b>{myDeposit.depositCode}</b> · Tiền cọc {formatVnd(myDeposit.depositAmount)}
              </div>
              <div className={styles.badgeRow}>
                <DepositStatusBadge status={myDeposit.status} />
                <PaymentStatusBadge status={myDeposit.paymentStatus} />
              </div>
              <div className={styles.muted}>
                Phương thức thanh toán: {myDeposit.paymentProvider === PAYMENT_PROVIDER.VNPAY ? 'VNPay' : 'Chuyển khoản / tại showroom'}
              </div>
            </div>
          </div>

          <CountdownTimer
            expiresAt={hold.expiresAt}
            clockOffsetMs={clockOffsetMs}
            onExpire={handleExpire}
            label="Hoàn tất thanh toán trong"
          />
          <div className={styles.muted}>
            Hết hạn lúc {formatDateTime(hold.expiresAt)} · Còn phải thanh toán sau cọc: <b>{formatVnd(myDeposit.remainingAmount)}</b>
          </div>

          {myDeposit.status === DEPOSIT_STATUS.PENDING_PAYMENT && (
            <>
              {vnpay.enabled && myDeposit.paymentStatus === PAYMENT_STATUS.UNPAID && (
                <div className={styles.mineActions}>
                  <Button type="primary" loading={payingVnpay} onClick={() => handlePayVnpay(myDeposit.id)}>
                    Thanh toán qua VNPay
                  </Button>
                  <span className={styles.muted}>ATM / QR / thẻ quốc tế — trạng thái cập nhật tự động.</span>
                </div>
              )}
              {/* Cọc chọn VNPay (và cổng đang bật) thì không hiện số tài khoản để khỏi chuyển khoản nhầm;
                  cổng VNPay bị tắt sau đó thì vẫn hiện hướng dẫn chuyển khoản làm phương án dự phòng. */}
              {!(myDeposit.paymentProvider === PAYMENT_PROVIDER.VNPAY && vnpay.enabled) && (
                <PaymentInstructions
                  instructions={myDeposit.paymentInstructions}
                  hotline={{ href: CONTACT_INFO.phoneHref, display: CONTACT_INFO.phoneDisplay }}
                />
              )}
            </>
          )}
          {myDeposit.status === DEPOSIT_STATUS.DEPOSIT_PAID && (
            <Alert
              type="success"
              showIcon
              title="TrustCar đã xác nhận nhận tiền cọc"
              description="Vui lòng liên hệ TrustCar để hoàn tất thanh toán phần còn lại và ký hợp đồng trước khi hết thời gian giữ xe."
              action={<Button size="small" href={CONTACT_INFO.phoneHref}>{CONTACT_INFO.phoneDisplay}</Button>}
            />
          )}

          <div className={styles.mineActions}>
            <Button onClick={() => navigate(DEPOSIT_PATHS.myDeposits)}>Xem lịch sử đặt cọc</Button>
            {myDeposit.status === DEPOSIT_STATUS.PENDING_PAYMENT && (
              <Popconfirm
                title="Hủy lượt giữ xe?"
                description="Xe sẽ được mở bán lại cho khách hàng khác."
                okText="Hủy giữ xe"
                cancelText="Không"
                okButtonProps={{ danger: true }}
                onConfirm={handleCancel}
              >
                <Button danger loading={cancelling}>Hủy giữ xe</Button>
              </Popconfirm>
            )}
          </div>
        </div>
      )}

      {state === CAR_STATE.RESERVED && !myDeposit && (
        <>
          {/* Không hiển thị bất kỳ thông tin nào của người đang giữ xe. */}
          <p className={styles.panelText}>Xe đang được một khách hàng khác giữ chỗ.</p>
          {hold?.expiresAt && (
            <CountdownTimer expiresAt={hold.expiresAt} clockOffsetMs={clockOffsetMs} onExpire={handleExpire} label="Lượt giữ xe kết thúc sau" />
          )}
          <DepositButton state={state} />
        </>
      )}

      {state === CAR_STATE.SOLD && (
        <Result status="info" title="Xe đã được bán" subTitle="Mời bạn tham khảo các xe tương tự." className={styles.soldResult} />
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button, Result } from 'antd'
import { CloseCircleFilled } from '@ant-design/icons'
import { fetchDeposit } from '../api/depositApi'
import { DEPOSIT_PATHS, VNPAY_MESSAGE_BY_CODE } from '../constants/depositConstants'

/**
 * KAN-99 — khách bấm hủy trên trang VNPay (vnp_ResponseCode=24) hoặc giao dịch
 * fail. Lượt cọc vẫn còn PENDING_PAYMENT cho đến hạn trả hoặc khi khách hủy.
 * Trả lại ở đơn mua của lượt cọc; cọc cũ chưa có đơn thì về trang lịch sử đặt cọc.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F09
 */
export default function DepositCancelPage() {
  const { id: depositId } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [purchaseId, setPurchaseId] = useState(null)
  const code = params.get('code') || ''
  const message = VNPAY_MESSAGE_BY_CODE[code] || 'Giao dịch VNPay đã bị hủy hoặc không thành công.'

  useEffect(() => {
    if (!depositId) return undefined
    let active = true
    fetchDeposit(depositId).then((deposit) => { if (active) setPurchaseId(deposit?.purchaseRequestId ?? null) }, () => {})
    return () => { active = false }
  }, [depositId])

  return (
    <Result
      icon={<CloseCircleFilled style={{ color: '#ef4444' }} />}
      title="Giao dịch VNPay chưa hoàn tất"
      subTitle={(
        <>
          {message} Lượt giữ xe của bạn vẫn còn — có thể thanh toán lại hoặc hủy tạm giữ.
        </>
      )}
      extra={[
        <Button
          key="retry"
          type="primary"
          onClick={() => navigate(purchaseId ? `/don-mua/${purchaseId}` : DEPOSIT_PATHS.myDeposits)}
        >
          Thử thanh toán lại
        </Button>,
        <Button key="home" onClick={() => navigate('/')}>Về trang chủ</Button>,
      ]}
    />
  )
}

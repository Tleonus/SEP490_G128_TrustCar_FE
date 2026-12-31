import { useEffect, useRef, useState } from 'react'
import { PlusOutlined } from '@ant-design/icons'
import { Alert, Button, Modal, Skeleton } from 'antd'
import { liveValuationApi } from './liveValuationApi'
import { Timestamp } from './SellCarCommon'
import { vehicleFacts, vehicleTitle } from './sellRequestRules'
import live from './LiveSellCar.module.css'

const EMPTY = { items: [], nextCursor: null, loading: true, error: false }

/**
 * Các phiếu khách đã nộp, để mở lại phiếu chưa gửi được cho showroom. Chỉ dựng khi khách mở.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F127
 */
export default function AssessmentHistory({ onClose, onPick, onNew, onOpenRequest }) {
  const [page, setPage] = useState(EMPTY)
  const [cursor, setCursor] = useState({ value: undefined, attempt: 0 })
  const latest = useRef(0)

  useEffect(() => {
    const current = ++latest.current
    const finish = (update) => { if (current === latest.current) setPage(update) }
    liveValuationApi.listAssessments(cursor.value).then(({ items, nextCursor }) => finish((shown) => {
      const seen = new Set(shown.items.map(({ id }) => id))
      return { items: cursor.value ? [...shown.items, ...items.filter(({ id }) => !seen.has(id))] : items, nextCursor, loading: false, error: false }
    }), () => finish((shown) => ({ ...shown, loading: false, error: true })))
    return () => { latest.current += 1 }
  }, [cursor])

  function read(value) {
    setPage((shown) => ({ ...shown, loading: true, error: false }))
    setCursor(({ attempt }) => ({ value, attempt: attempt + 1 }))
  }

  return (
    <Modal open title="Phiếu đã nộp" onCancel={onClose} footer={null} width={640}>
      {page.error && <Alert type="warning" showIcon title="Chưa tải được phiếu"
        action={<Button size="small" onClick={() => read(cursor.value)} loading={page.loading}>Thử lại</Button>} />}
      {page.loading && page.items.length === 0 && <Skeleton active paragraph={{ rows: 2 }} />}
      {!page.loading && !page.error && page.items.length === 0 && <p>Bạn chưa nộp phiếu nào.</p>}
      {page.items.length > 0 && <ul className={live.historyList}>
        {page.items.map(({ id, vehicle = {}, submittedAt, openRequest }) => (
          <li className={live.historyRow} key={id}>
            <div>
              <strong>{vehicleTitle(vehicle)}</strong>
              <span>{vehicleFacts(vehicle)}</span>
              <span>Nộp <Timestamp value={submittedAt} />{openRequest && ` · Đã gửi showroom, hồ sơ ${openRequest.code}`}</span>
            </div>
            {openRequest
              ? <Button onClick={() => onOpenRequest(openRequest.id)} aria-label={`Xem hồ sơ ${openRequest.code}`}>Xem hồ sơ</Button>
              : <Button onClick={() => onPick(id)} aria-label={`Mở phiếu ${vehicleTitle(vehicle)}`}>Mở phiếu</Button>}
          </li>
        ))}
      </ul>}
      <div className={live.historyActions}>
        {page.nextCursor && <Button loading={page.loading} onClick={() => read(page.nextCursor)}>Xem thêm</Button>}
        <Button type="primary" icon={<PlusOutlined />} onClick={onNew}>Làm phiếu mới</Button>
      </div>
    </Modal>
  )
}

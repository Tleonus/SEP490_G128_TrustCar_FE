import { useCallback } from 'react'
import { Button, Empty, Pagination, Skeleton } from 'antd'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Section, Timestamp } from '../sell-car/SellCarCommon'
import { useLoad } from '../sell-car/useLoad'
import { formatVisit } from '../sell-car/visitTime'
import { customerPurchaseApi } from './purchaseApi'
import { PurchaseCar, PurchaseLoadError, PurchaseStatusTag } from './PurchaseParts'
import { depositLabel } from './purchaseRules'
import sell from '../sell-car/SellCar.module.css'
import styles from './CarPurchase.module.css'

function PurchaseRow({ request }) {
  return (
    <Link className={styles.listRow} to={`/don-mua/${request.id}`} aria-label={`Xem đơn ${request.code}, ${request.car.title}`}>
      <PurchaseCar car={request.car} />
      <span className={styles.listMeta}>
        <PurchaseStatusTag status={request.status} />
        <span>{request.code}</span>
        <span>Hẹn {formatVisit(request.visit.scheduledAt)}</span>
        <span>{depositLabel(request)}</span>
        <span>Gửi <Timestamp value={request.createdAt} /></span>
      </span>
    </Link>
  )
}

/**
 * Các đơn mua của khách: /don-mua.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F05
 */
export default function MyPurchasesPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get('trang'), 10) || 1)
  const { loading, data, error, reload } = useLoad(useCallback((options) => customerPurchaseApi.list({ page, ...options }), [page]))
  return (
    <div className={sell.shell}>
      <header className={sell.intro}>
        <h1>Đơn mua của tôi</h1>
        <p>Theo dõi lịch xem xe và tiền cọc của từng đơn.</p>
      </header>
      <Section title="Đơn đã gửi">
        {loading && !data && <Skeleton active />}
        {error && <PurchaseLoadError error={error} onRetry={reload} />}
        {data?.items.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Bạn chưa có đơn mua nào">
          <Button type="primary" onClick={() => navigate('/xe')}>Xem xe đang bán</Button>
        </Empty>}
        {data?.items.length > 0 && <ul className={styles.list}>{data.items.map((request) => <li key={request.id}><PurchaseRow request={request} /></li>)}</ul>}
        {data?.meta?.totalPages > 1 && <Pagination className={sell.pagination} current={page} total={data.meta.total} pageSize={data.meta.limit}
          showSizeChanger={false} disabled={loading} onChange={(next) => setParams(next > 1 ? { trang: String(next) } : {})} />}
      </Section>
    </div>
  )
}

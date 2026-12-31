import { useCallback, useState } from 'react'
import { Button, Checkbox, Empty, Pagination, Select, Skeleton } from 'antd'
import { ArrowLeftOutlined, ArrowRightOutlined, CarOutlined, PlusOutlined } from '@ant-design/icons'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ADMIN_PATHS } from '../../router/paths'
import { useAuthStore } from '../../store/useAuthStore'
import { cdnImage, ImageWidth } from '../../utils/cdnImage'
import { formatPrice } from '../../utils/format'
import { Timestamp } from '../sell-car/SellCarCommon'
import { useLoad } from '../sell-car/useLoad'
import { formatVisit } from '../sell-car/visitTime'
import { staffPurchaseApi } from './purchaseApi'
import { PurchaseLoadError, PurchaseStatusTag } from './PurchaseParts'
import { depositLabel, PURCHASE_STATUS, statusView } from './purchaseRules'
import StaffPurchaseCreate from './StaffPurchaseCreate'
import StaffPurchaseDetail from './StaffPurchaseDetail'
import styles from '../sell-car/SellCar.module.css'
import own from './CarPurchase.module.css'

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  ...Object.keys(PURCHASE_STATUS).map((value) => ({ value, label: statusView(value, { staff: true }).label })),
]

function PurchaseRow({ request, search }) {
  const { car, visit, handler } = request
  return (
    <Link className={`${styles.requestRow} ${own.staffRow}`} to={ADMIN_PATHS.purchase(request.id)} state={{ search }} aria-label={`Xem đơn ${request.code}`}>
      <span className={styles.requestVehicle}>
        <span className={styles.requestThumb} aria-hidden="true">{car.imageUrl ? <img src={cdnImage(car.imageUrl, ImageWidth.SMALL)} alt="" /> : <CarOutlined />}</span>
        <span><strong>{car.title}</strong><small>{car.vehicleCode} · {formatPrice(car.priceVnd)}</small></span>
      </span>
      <span><strong>{request.customerName || 'Chưa có tên'}</strong><small>{request.code}</small></span>
      <span>
        <PurchaseStatusTag status={request.status} staff />
        <small>{depositLabel(request)}{request.reviewRequired && ', cần kiểm tra'}</small>
      </span>
      <span>{handler?.name || 'Chưa có người phụ trách'}<small>Hẹn {formatVisit(visit.scheduledAt)}</small></span>
      <span className={styles.requestTime}><Timestamp value={request.createdAt} /><ArrowRightOutlined aria-hidden="true" /></span>
    </Link>
  )
}

/**
 * Bộ lọc nằm trên địa chỉ trang, nên quay lại từ chi tiết vẫn đúng danh sách đang xem.
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F13
 */
function PurchaseList() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get('trang'), 10) || 1)
  const status = Object.hasOwn(PURCHASE_STATUS, params.get('trang-thai') ?? '') ? params.get('trang-thai') : ''
  const mine = params.get('cua-toi') === '1'
  const { loading, data, error, reload } = useLoad(useCallback((options) => staffPurchaseApi.list({ page, status, mine, ...options }), [page, status, mine]))

  function show(next) {
    const view = { page: 1, status, mine, ...next }
    setParams({
      ...(view.status ? { 'trang-thai': view.status } : {}), ...(view.mine ? { 'cua-toi': '1' } : {}), ...(view.page > 1 ? { trang: String(view.page) } : {}),
    })
  }
  return (
    <div className={`${styles.panel} ${styles.queuePanel}`}>
      <div className={styles.toolbar}>
        <Select aria-label="Lọc theo trạng thái" options={STATUS_OPTIONS} size="large" value={status} onChange={(value) => show({ status: value })} />
        <Checkbox checked={mine} onChange={(event) => show({ mine: event.target.checked })}>Đơn của tôi</Checkbox>
      </div>
      {error && <PurchaseLoadError error={error} onRetry={reload} />}
      {loading && !data && <Skeleton active />}
      {data && <p className={styles.listCount} role="status">{data.meta?.total ?? data.items.length} đơn</p>}
      {data?.items.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={status || mine ? 'Không có đơn phù hợp' : 'Chưa có đơn mua nào'}>
        {(status || mine || page > 1) && <Button onClick={() => setParams({})}>Xóa bộ lọc</Button>}
      </Empty>}
      {data?.items.length > 0 && <div className={styles.requestList}>
        <div className={styles.tableHead} aria-hidden="true">
          <span>Xe</span><span>Khách hàng / Mã</span><span>Trạng thái</span><span>Phụ trách / Giờ hẹn</span><span>Gửi lúc</span>
        </div>
        <ul>{data.items.map((request) => <li key={request.id}><PurchaseRow request={request} search={params.toString()} /></li>)}</ul>
      </div>}
      {data?.meta?.totalPages > 1 && <Pagination className={styles.pagination} current={page} total={data.meta.total} pageSize={data.meta.limit}
        showSizeChanger={false} disabled={loading} onChange={(next) => show({ page: next })} />}
    </div>
  )
}

/** Đơn mua xe của nhân viên: /admin/don-mua và /admin/don-mua/:id. */
export default function StaffPurchasesPage() {
  const user = useAuthStore((state) => state.user)
  const { id } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  function created(request, { keptVisit }) {
    setCreating(false)
    navigate(ADMIN_PATHS.purchase(request.id), { state: { keptVisit } })
  }
  return (
    <div className={styles.adminShell}>
      <header className={styles.intro}>
        {id && <Link className={styles.backLink} to={{ pathname: ADMIN_PATHS.purchases, search: state?.search }}><ArrowLeftOutlined /> Danh sách đơn mua xe</Link>}
        <div className={styles.requestBar}>
          <h1>{id ? 'Chi tiết đơn mua xe' : 'Đơn mua xe'}</h1>
          {!id && <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Tạo đơn giúp khách</Button>}
        </div>
        {!id && <p>Xác nhận lịch xem xe, gửi chính sách cọc và nhận cọc tại showroom.</p>}
      </header>
      {id ? <StaffPurchaseDetail key={id} id={id} user={user} keptVisit={Boolean(state?.keptVisit)} /> : <PurchaseList />}
      {creating && <StaffPurchaseCreate onClose={() => setCreating(false)} onCreated={created} />}
    </div>
  )
}

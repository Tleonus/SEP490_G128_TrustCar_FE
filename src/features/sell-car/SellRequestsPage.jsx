import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Checkbox, Empty, Input, Pagination, Select, Skeleton } from 'antd'
import { ArrowLeftOutlined, ArrowRightOutlined, CarOutlined } from '@ant-design/icons'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ADMIN_PATHS } from '../../router/paths'
import { useAuthStore } from '../../store/useAuthStore'
import { isDeliveryOnly } from '../../utils/roles'
import { canHandleContracts } from './contractRules'
import { canClaimHandover, DELIVERY_STATUSES, isDeliveryStaff } from './handoverRules'
import { DueTag, StatusTag, Timestamp } from './SellCarCommon'
import { forgetDemoRequests } from './demoCleanup'
import StaffSellRequest from './StaffSellRequest'
import { canReadSellRequests } from './sellCarAccess'
import { handoverApi, staffSellRequestApi } from './sellRequestApi'
import { canHandleSellRequests, isAtShowroom, needsFreshCopy, SELL_REQUEST_STATUS, sellRequestErrorText, statusView, vehicleFacts, vehicleTitle } from './sellRequestRules'
import { useLoad } from './useLoad'
import { formatVisit, vietnamDate } from './visitTime'
import styles from './SellCar.module.css'

const optionsOf = (statuses) => [
  { value: '', label: 'Tất cả trạng thái' },
  ...statuses.map((value) => ({ value, label: statusView(value, { staff: true }).label })),
]
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const VISIT_STATUSES = ['VISIT_SCHEDULED', 'VISIT_MISSED']

const statusOptions = optionsOf(Object.keys(SELL_REQUEST_STATUS))
const deliveryOptions = optionsOf(DELIVERY_STATUSES)

function RequestRow({ request, search }) {
  return (
    <Link className={styles.requestRow} to={ADMIN_PATHS.sellRequest(request.id)} state={{ search }} aria-label={`Xem hồ sơ ${request.code}`}>
      <span className={styles.requestVehicle}>
        <span className={styles.requestThumb} aria-hidden="true"><CarOutlined /></span>
        <span><strong>{vehicleTitle(request.vehicle)}</strong><small>{vehicleFacts(request.vehicle)}</small></span>
      </span>
      <span><strong>{request.customerName || 'Chưa có tên'}</strong><small>{request.code}</small></span>
      <span>
        <StatusTag status={request.status} staff atShowroom={isAtShowroom(request)} />
        <DueTag request={request} />
        {request.reappraisalCount > 0 && <small>Thẩm định lại {request.reappraisalCount} lần</small>}
        {request.visit && VISIT_STATUSES.includes(request.status) && <small>Hẹn {formatVisit(request.visit.scheduledAt)}</small>}
      </span>
      <span>
        {request.assignee === undefined ? null : request.assignee ? request.assignee.name || 'Chưa có tên' : 'Chưa có người nhận'}
        {request.contractHandler && <small>Hợp đồng: {request.contractHandler.name || 'Chưa có tên'}</small>}
        {request.handoverHandler && <small>Nhận xe: {request.handoverHandler.name || 'Chưa có tên'}</small>}
      </span>
      <span className={styles.requestTime}><Timestamp value={request.receivedAt ?? request.updatedAt} /><ArrowRightOutlined aria-hidden="true" /></span>
    </Link>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F59 */
function ClaimHandover({ request, busy, onClaim }) {
  return (
    <div className={styles.rowAction}>
      <Button type="primary" loading={busy === request.id} disabled={Boolean(busy) && busy !== request.id}
        aria-label={`Nhận việc hồ sơ ${request.code}`} onClick={() => onClaim(request)}>Nhận việc</Button>
    </div>
  )
}

/**
 * Bộ lọc nằm trên địa chỉ trang, nên quay lại từ chi tiết vẫn đúng danh sách đang xem.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F10
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F19
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F31
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F44
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F59
 */
function RequestsList({ user }) {
  const [canHandle, canContract, delivers, deliveryOnly] = [canHandleSellRequests(user), canHandleContracts(user), isDeliveryStaff(user), isDeliveryOnly(user)]
  const navigate = useNavigate()
  const [claiming, setClaiming] = useState('')
  const [claimError, setClaimError] = useState(null)
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get('trang'), 10) || 1)
  const status = Object.hasOwn(SELL_REQUEST_STATUS, params.get('trang-thai') ?? '') ? params.get('trang-thai') : ''
  const mine = canHandle && params.get('cua-toi') === '1'
  const contractMine = canContract && params.get('ky-gui') === '1'
  const handoverMine = delivers && params.get('nhan-xe') === '1'
  const visitDate = DATE_PATTERN.test(params.get('ngay-hen') ?? '') ? params.get('ngay-hen') : ''
  const today = vietnamDate(useState(() => Date.now())[0])
  const load = useCallback((options) => staffSellRequestApi.list({ page, status, mine, contractMine, handoverMine, visitDate, ...options }),
    [page, status, mine, contractMine, handoverMine, visitDate])
  const { loading, data, error, reload } = useLoad(load)

  const waiting = status === 'CONSIGNMENT_REQUESTED'
  const awaitingCar = status === 'AWAITING_HANDOVER'
  const filtered = Boolean(status || mine || contractMine || handoverMine || visitDate)

  function show(next) {
    const view = { page: 1, status, mine, contractMine, handoverMine, visitDate, ...next }
    setParams({
      ...(view.status ? { 'trang-thai': view.status } : {}),
      ...(view.mine ? { 'cua-toi': '1' } : {}),
      ...(view.contractMine ? { 'ky-gui': '1' } : {}),
      ...(view.handoverMine ? { 'nhan-xe': '1' } : {}),
      ...(view.visitDate ? { 'ngay-hen': view.visitDate } : {}),
      ...(view.page > 1 ? { trang: String(view.page) } : {}),
    })
  }

  async function claim({ id, version }) {
    setClaiming(id)
    setClaimError(null)
    try {
      await handoverApi.claim(id, { version })
      navigate(ADMIN_PATHS.sellRequest(id), { state: { search: params.toString() } })
    } catch (failure) {
      setClaimError(needsFreshCopy(failure) ? 'Việc này vừa có người nhận hoặc hồ sơ vừa thay đổi. Danh sách đã được tải lại.' : sellRequestErrorText(failure))
      setClaiming('')
      reload()
    }
  }

  return (
    <div className={`${styles.panel} ${styles.queuePanel}`}>
      <div className={styles.toolbar}>
        <Select aria-label="Lọc theo trạng thái" options={deliveryOnly ? deliveryOptions : statusOptions} size="large" value={status} onChange={(value) => show({ status: value })} />
        {canHandle && <Checkbox checked={mine} onChange={(event) => show({ mine: event.target.checked })}>Hồ sơ của tôi</Checkbox>}
        {canContract && <>
          <Checkbox checked={contractMine} onChange={(event) => show({ contractMine: event.target.checked })}>Ký gửi của tôi</Checkbox>
          <Button size="large" type={waiting ? 'primary' : 'default'} aria-pressed={waiting}
            onClick={() => show({ status: waiting ? '' : 'CONSIGNMENT_REQUESTED' })}>Chờ hợp đồng</Button>
        </>}
        {delivers && <>
          <Checkbox checked={handoverMine} onChange={(event) => show({ handoverMine: event.target.checked })}>Việc nhận xe của tôi</Checkbox>
          <Button size="large" type={awaitingCar ? 'primary' : 'default'} aria-pressed={awaitingCar}
            onClick={() => show({ status: awaitingCar ? '' : 'AWAITING_HANDOVER' })}>Chờ nhận xe</Button>
        </>}
        {!deliveryOnly && <div className={styles.dayFilter}>
          <label htmlFor="visit-day">Ngày hẹn</label>
          <Input id="visit-day" type="date" size="large" value={visitDate} onChange={(event) => show({ visitDate: event.target.value })} />
          <Button size="large" type={visitDate === today ? 'primary' : 'default'} aria-pressed={visitDate === today}
            onClick={() => show({ visitDate: visitDate === today ? '' : today })}>Hôm nay</Button>
        </div>}
      </div>
      {error && <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
      {claimError && <Alert showIcon type="warning" title={claimError} />}
      {loading && !data && <Skeleton active />}
      {data && <p className={styles.listCount} role="status">{data.meta?.total ?? data.items.length} hồ sơ</p>}
      {data?.items.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={awaitingCar ? 'Không có xe nào chờ nhận' : filtered ? 'Không có hồ sơ phù hợp' : 'Chưa có hồ sơ nào'}>
          {(filtered || page > 1) && <Button onClick={() => setParams({})}>Xóa bộ lọc</Button>}
        </Empty>
      )}
      {data?.items.length > 0 && (
        <div className={styles.requestList}>
          <div className={styles.tableHead} aria-hidden="true">
            <span>Xe</span><span>Khách hàng / Mã</span><span>Trạng thái</span><span>Người phụ trách</span><span>{deliveryOnly ? 'Cập nhật' : 'Tiếp nhận'}</span>
          </div>
          <ul>
            {data.items.map((request) => (
              <li key={request.id}>
                <RequestRow request={request} search={params.toString()} />
                {canClaimHandover(request, user) && delivers && <ClaimHandover request={request} busy={claiming} onClaim={claim} />}
              </li>
            ))}
          </ul>
        </div>
      )}
      {data?.meta?.totalPages > 1 && <Pagination className={styles.pagination} current={page} total={data.meta.total}
        pageSize={data.meta.limit} showSizeChanger={false} disabled={loading} onChange={(next) => show({ page: next })} />}
    </div>
  )
}

export default function SellRequestsPage() {
  const user = useAuthStore((state) => state.user)
  const { requestId } = useParams()
  const { state } = useLocation()
  useEffect(forgetDemoRequests, [])
  if (!canReadSellRequests(user)) return <Navigate to="/" replace />
  return (
    <div className={styles.adminShell}>
      <header className={styles.intro}>
        {requestId && <Link className={styles.backLink} to={{ pathname: ADMIN_PATHS.sellRequests, search: state?.search }}>
          <ArrowLeftOutlined /> Danh sách yêu cầu bán
        </Link>}
        <h1>{requestId ? 'Chi tiết hồ sơ bán xe' : 'Danh sách yêu cầu bán'}</h1>
        {!requestId && <p>{isDeliveryOnly(user) ? 'Nhận xe ký gửi tại showroom và lập biên bản.' : 'Nhận hồ sơ, thẩm định, gửi giá, làm hợp đồng ký gửi và nhận xe.'}</p>}
      </header>
      {requestId
        ? <StaffSellRequest key={requestId} requestId={requestId} user={user} />
        : <RequestsList user={user} />}
    </div>
  )
}

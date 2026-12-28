import { useCallback, useEffect, useState } from 'react'
import { Alert, Button, Checkbox, Empty, Input, Pagination, Select, Skeleton } from 'antd'
import { ArrowLeftOutlined, ArrowRightOutlined, CarOutlined } from '@ant-design/icons'
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ADMIN_PATHS } from '../../router/paths'
import { useAuthStore } from '../../store/useAuthStore'
import { canHandleContracts } from './contractRules'
import { StatusTag, Timestamp } from './SellCarCommon'
import { forgetDemoRequests } from './demoCleanup'
import StaffSellRequest from './StaffSellRequest'
import { canReadSellRequests } from './sellCarAccess'
import { staffSellRequestApi } from './sellRequestApi'
import { canHandleSellRequests, SELL_REQUEST_STATUS, sellRequestErrorText, statusView, vehicleFacts, vehicleTitle } from './sellRequestRules'
import { useLoad } from './useLoad'
import { formatVisit, vietnamDate } from './visitTime'
import styles from './SellCar.module.css'

const statusOptions = [
  { value: '', label: 'Tất cả trạng thái' },
  ...Object.keys(SELL_REQUEST_STATUS).map((value) => ({ value, label: statusView(value, { staff: true }).label })),
]
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const VISIT_STATUSES = ['VISIT_SCHEDULED', 'VISIT_MISSED']

function RequestRow({ request, search }) {
  return (
    <Link className={styles.requestRow} to={ADMIN_PATHS.sellRequest(request.id)} state={{ search }} aria-label={`Xem hồ sơ ${request.code}`}>
      <span className={styles.requestVehicle}>
        <span className={styles.requestThumb} aria-hidden="true"><CarOutlined /></span>
        <span><strong>{vehicleTitle(request.vehicle)}</strong><small>{vehicleFacts(request.vehicle)}</small></span>
      </span>
      <span><strong>{request.customerName || 'Chưa có tên'}</strong><small>{request.code}</small></span>
      <span>
        <StatusTag status={request.status} staff />
        {request.visit && VISIT_STATUSES.includes(request.status) && <small>Hẹn {formatVisit(request.visit.scheduledAt)}</small>}
      </span>
      <span>
        {request.assignee ? request.assignee.name || 'Chưa có tên' : 'Chưa có người nhận'}
        {request.contractHandler && <small>Hợp đồng: {request.contractHandler.name || 'Chưa có tên'}</small>}
      </span>
      <span className={styles.requestTime}><Timestamp value={request.receivedAt} /><ArrowRightOutlined aria-hidden="true" /></span>
    </Link>
  )
}

/**
 * Bộ lọc nằm trên địa chỉ trang, nên quay lại từ chi tiết vẫn đúng danh sách đang xem.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F10
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F19
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F31
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F44
 */
function RequestsList({ canHandle, canContract }) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get('trang'), 10) || 1)
  const status = Object.hasOwn(SELL_REQUEST_STATUS, params.get('trang-thai') ?? '') ? params.get('trang-thai') : ''
  const mine = canHandle && params.get('cua-toi') === '1'
  const contractMine = canContract && params.get('ky-gui') === '1'
  const visitDate = DATE_PATTERN.test(params.get('ngay-hen') ?? '') ? params.get('ngay-hen') : ''
  const today = vietnamDate(useState(() => Date.now())[0])
  const load = useCallback((options) => staffSellRequestApi.list({ page, status, mine, contractMine, visitDate, ...options }),
    [page, status, mine, contractMine, visitDate])
  const { loading, data, error, reload } = useLoad(load)

  const waiting = status === 'CONSIGNMENT_REQUESTED'
  const filtered = Boolean(status || mine || contractMine || visitDate)

  function show(next) {
    const view = { page: 1, status, mine, contractMine, visitDate, ...next }
    setParams({
      ...(view.status ? { 'trang-thai': view.status } : {}),
      ...(view.mine ? { 'cua-toi': '1' } : {}),
      ...(view.contractMine ? { 'ky-gui': '1' } : {}),
      ...(view.visitDate ? { 'ngay-hen': view.visitDate } : {}),
      ...(view.page > 1 ? { trang: String(view.page) } : {}),
    })
  }

  return (
    <div className={`${styles.panel} ${styles.queuePanel}`}>
      <div className={styles.toolbar}>
        <Select aria-label="Lọc theo trạng thái" options={statusOptions} size="large" value={status} onChange={(value) => show({ status: value })} />
        {canHandle && <Checkbox checked={mine} onChange={(event) => show({ mine: event.target.checked })}>Hồ sơ của tôi</Checkbox>}
        {canContract && <>
          <Checkbox checked={contractMine} onChange={(event) => show({ contractMine: event.target.checked })}>Ký gửi của tôi</Checkbox>
          <Button size="large" type={waiting ? 'primary' : 'default'} aria-pressed={waiting}
            onClick={() => show({ status: waiting ? '' : 'CONSIGNMENT_REQUESTED' })}>Chờ hợp đồng</Button>
        </>}
        <div className={styles.dayFilter}>
          <label htmlFor="visit-day">Ngày hẹn</label>
          <Input id="visit-day" type="date" size="large" value={visitDate} onChange={(event) => show({ visitDate: event.target.value })} />
          <Button size="large" type={visitDate === today ? 'primary' : 'default'} aria-pressed={visitDate === today}
            onClick={() => show({ visitDate: visitDate === today ? '' : today })}>Hôm nay</Button>
        </div>
      </div>
      {error && <Alert showIcon type="error" title={sellRequestErrorText(error)} action={<Button size="small" onClick={reload}>Thử lại</Button>} />}
      {loading && !data && <Skeleton active />}
      {data && <p className={styles.listCount} role="status">{data.meta?.total ?? data.items.length} hồ sơ</p>}
      {data?.items.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={filtered ? 'Không có hồ sơ phù hợp' : 'Chưa có khách gửi hồ sơ bán xe'}>
          {(filtered || page > 1) && <Button onClick={() => setParams({})}>Xóa bộ lọc</Button>}
        </Empty>
      )}
      {data?.items.length > 0 && (
        <div className={styles.requestList}>
          <div className={styles.tableHead} aria-hidden="true">
            <span>Xe</span><span>Khách hàng / Mã</span><span>Trạng thái</span><span>Người phụ trách</span><span>Tiếp nhận</span>
          </div>
          <ul>
            {data.items.map((request) => <li key={request.id}><RequestRow request={request} search={params.toString()} /></li>)}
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
        {!requestId && <p>Nhận hồ sơ, thẩm định, gửi giá và làm hợp đồng ký gửi.</p>}
      </header>
      {requestId
        ? <StaffSellRequest key={requestId} requestId={requestId} user={user} />
        : <RequestsList canHandle={canHandleSellRequests(user)} canContract={canHandleContracts(user)} />}
    </div>
  )
}

import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Alert, App, Button, Empty, Grid, Input, Pagination, Select, Skeleton, Table, Tabs, Tag } from 'antd'
import { ArrowRightOutlined, FileSearchOutlined, FormOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { loadOrCreateInspectionDraft } from '../api/inspectionApi'
import { useInspectionQueue } from '../hooks/useInspectionQueue'
import InspectionLookup from '../components/InspectionLookup'
import { useDebounce } from '../../../hooks/useDebounce'
import { ErrorState } from '../../../components/common/StateBlock'
import { formatMileage } from '../../../utils/format'
import { ADMIN_PATHS } from '../../../router/paths'
import { useInspectionAccess } from '../hooks/useInspectionAccess'
import { QUEUE_PAGE_SIZE } from '../constants/inspectionConstants'
import { inspectionPath } from '../data/inspectionForm'
import { getInspectionCarTitle, getQueueStatus, QUEUE_STATUS } from '../data/inspectionVehicle'
import { inspectionErrorMessage } from '../utils/inspectionErrors'
import styles from '../styles/InspectionQueuePage.module.css'
import workspace from '../../../components/common/CpoWorkspace.module.css'

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả' },
  ...Object.entries(QUEUE_STATUS).map(([value, { label }]) => ({ value, label })),
]

function QueueSkeleton() {
  return (
    <div className={workspace.skeleton} role="status" aria-label="Đang tải danh sách kiểm định">
      {[0, 1, 2, 3].map((key) => <Skeleton key={key} active paragraph={{ rows: 1 }} />)}
    </div>
  )
}

function vehiclePath(carId) {
  return `${ADMIN_PATHS.inspection}/${encodeURIComponent(carId)}`
}

function InspectionQueue({ access }) {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const { md } = Grid.useBreakpoint()
  const [searchParams, setSearchParams] = useSearchParams()
  const [lookupOpen, setLookupOpen] = useState(false)
  const [starting, setStarting] = useState(null)
  const startLock = useRef(false)

  const keyword = searchParams.get('search') || ''
  const rawStatus = searchParams.get('status')
  const statusFilter = Object.hasOwn(QUEUE_STATUS, rawStatus) ? rawStatus : 'ALL'
  const requestedPage = Number(searchParams.get('page'))
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, 10000) : 1
  const debouncedKeyword = useDebounce(keyword, 400)

  const filters = useMemo(() => ({
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    search: debouncedKeyword.trim().slice(0, 100) || undefined,
    page,
    limit: QUEUE_PAGE_SIZE,
  }), [debouncedKeyword, page, statusFilter])

  const { items, total, loading, error, reload } = useInspectionQueue(filters)

  function updateParams(changes) {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([key, value]) => {
      if (value && value !== 'ALL') next.set(key, value)
      else next.delete(key)
    })
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next, { replace: 'search' in changes })
  }

  async function start(carId) {
    if (startLock.current) return
    startLock.current = true
    setStarting(carId)
    try {
      const { record } = await loadOrCreateInspectionDraft(carId)
      navigate(inspectionPath(record._id))
    } catch (error) {
      message.error(inspectionErrorMessage(error, 'Không mở được phiếu kiểm định.'))
      reload()
    } finally {
      startLock.current = false
      setStarting(null)
    }
  }

  function renderVehicle(car) {
    return (
      <div className={styles.vehicle}>
        <Link to={vehiclePath(car._id)} className={styles.carName}>{getInspectionCarTitle(car) || 'Hồ sơ xe'}</Link>
        <div className={styles.carMeta}>
          {car.vehicleCode && <span className={styles.carCode}>{car.vehicleCode}</span>}
          {car.year && <span>{car.year}</span>}
          {Number.isFinite(car.mileage) && <span>{formatMileage(car.mileage)}</span>}
        </div>
      </div>
    )
  }

  function renderStatus(car) {
    const { color, label } = getQueueStatus(car)
    return <Tag className={styles.status} color={color}>{label}</Tag>
  }

  function renderCertificate(car) {
    return <Link className={styles.carCode} to={`${ADMIN_PATHS.cpoCertificates}/${encodeURIComponent(car._id)}`}>{car.cpoCertificateId}</Link>
  }

  function renderAction(car) {
    const { startLabel, openLabel } = getQueueStatus(car)
    const recordId = car.openInspection?._id
    const canStart = Boolean(startLabel && access.write && !recordId)
    const label = recordId ? openLabel || 'Xem hồ sơ' : canStart ? startLabel : 'Mở hồ sơ xe'
    return (
      <Button
        icon={<ArrowRightOutlined />}
        iconPlacement="end"
        className={styles.rowAction}
        loading={starting === car._id}
        disabled={canStart && Boolean(starting)}
        onClick={() => canStart ? start(car._id) : navigate(recordId ? inspectionPath(recordId) : vehiclePath(car._id))}
        aria-label={`${label} xe ${car.vehicleCode || getInspectionCarTitle(car)}`}
      >
        {label}
      </Button>
    )
  }

  const changeStatus = (value) => updateParams({ status: value })
  const columns = [
    { title: 'Xe', key: 'vehicle', render: (_, car) => renderVehicle(car) },
    { title: 'Trạng thái', key: 'status', width: 175, render: (_, car) => renderStatus(car) },
    { title: 'Chứng nhận', key: 'certificate', width: 170, render: (_, car) => car.cpoCertificateId ? renderCertificate(car) : <span className={styles.muted}>Chưa cấp</span> },
    { title: 'Thao tác', key: 'action', width: 175, align: 'right', render: (_, car) => renderAction(car) },
  ]
  const hasFilters = statusFilter !== 'ALL' || Boolean(keyword)

  return (
    <div className={workspace.page}>
      <header className={workspace.header}>
        <div>
          <h1 className={workspace.title}>Kiểm định xe</h1>
          <p className={workspace.description}>Theo dõi xe trong kho và mở đúng phiếu kiểm định.</p>
        </div>
        <div className={workspace.actions}>
          <Link to={ADMIN_PATHS.inspectionTemplates}>
            <Button icon={<FormOutlined />}>Mẫu kiểm định</Button>
          </Link>
          <Button icon={<FileSearchOutlined />} onClick={() => setLookupOpen(true)}>Mở theo mã</Button>
        </div>
      </header>

      <section className={`${workspace.surface} ${styles.queue}`} aria-label="Danh sách xe kiểm định" aria-busy={loading}>
        {md && <Tabs
          className={styles.statusTabs}
          activeKey={statusFilter}
          items={STATUS_OPTIONS.map(({ value, label }) => ({ key: value, label }))}
          onChange={changeStatus}
        />}
        <div className={styles.filters}>
          <div className={workspace.field}>
            <label htmlFor="inspection-search">Tìm xe</label>
            <Input id="inspection-search" allowClear maxLength={100} prefix={<SearchOutlined />}
              placeholder="Mã xe, VIN, hãng hoặc dòng xe" value={keyword}
              onChange={(event) => updateParams({ search: event.target.value })}
            />
          </div>
          {!md && <div className={workspace.field}>
            <label htmlFor="inspection-status">Trạng thái kiểm định</label>
            <Select id="inspection-status" options={STATUS_OPTIONS} value={statusFilter} onChange={changeStatus} />
          </div>}
          <div className={styles.resultsMeta}>
            <p className={workspace.count} aria-live="polite">{loading ? 'Đang tải…' : `${total} xe`}</p>
            {!error && <Button icon={<ReloadOutlined />} onClick={reload} loading={loading}>Tải lại</Button>}
          </div>
        </div>

        {error ? <ErrorState message={error} onRetry={reload} /> : loading ? <QueueSkeleton /> : items.length === 0 ? (
          <Empty className={workspace.empty} image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={hasFilters ? 'Không có xe khớp bộ lọc.' : 'Chưa có xe cần kiểm định.'}>
            {hasFilters && <Button onClick={() => updateParams({ search: '', status: 'ALL' })}>Xóa bộ lọc</Button>}
          </Empty>
        ) : (
          md ? (
            <Table
              rowKey="_id" columns={columns} dataSource={items} pagination={false} scroll={{ x: 720 }}
            />
          ) : (
            <ul className={styles.mobileList}>
              {items.map((car) => (
                <li key={car._id}>
                  {renderVehicle(car)}
                  <div className={styles.mobileMeta}>
                    {renderStatus(car)}
                    {car.cpoCertificateId && renderCertificate(car)}
                  </div>
                  {renderAction(car)}
                </li>
              ))}
            </ul>
          )
        )}
        {!error && !loading && total > QUEUE_PAGE_SIZE && (
          <div className={workspace.pagination}>
            <Pagination current={page} pageSize={QUEUE_PAGE_SIZE} total={total} showSizeChanger={false}
              size={md ? 'default' : 'small'} onChange={(next) => updateParams({ page: String(next) })} />
          </div>
        )}
      </section>
      <InspectionLookup open={lookupOpen} onClose={() => setLookupOpen(false)} />
    </div>
  )
}

export default function InspectionQueuePage() {
  const access = useInspectionAccess()
  if (access.loading) return <div className={workspace.page}><div className={workspace.surface}><QueueSkeleton /></div></div>
  if (access.error) return <ErrorState message={access.error} onRetry={access.retry} />
  if (!access.read) return <Alert type="warning" showIcon title="Tài khoản chưa có quyền xem phiếu kiểm định." />
  return <InspectionQueue access={access} />
}

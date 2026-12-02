import { useEffect, useState } from 'react'
import { Alert, Button, Empty, Input, Select, Skeleton } from 'antd'
import {
  ArrowLeftOutlined, ArrowRightOutlined, CameraOutlined, CarOutlined, LockOutlined,
  PhoneOutlined, SearchOutlined,
} from '@ant-design/icons'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ADMIN_PATHS } from '../../router/paths'
import { useAuthStore } from '../../store/useAuthStore'
import { formatPrice } from '../../utils/format'
import { AssessmentResult } from './Assessment'
import { Photo, PhotoGallery, Section, StatusTag, Timestamp, VehicleSummary } from './SellCarCommon'
import { PriceCard } from './Valuation'
import { canReadProcurement, canReadSellRequests } from './sellCarAccess'
import { answerLabels, policy, procurementFor, sampleRequests, statusLabels } from './sellCarMock'
import { listLocalSellRequests } from './sellCarRepository'
import styles from './SellCar.module.css'

const filters = [
  { value: 'all', label: 'Tất cả kết quả' },
  ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
]

function vehicleName(request) {
  const { make, model } = request.assessment.draft.vehicle
  return [make, model].filter(Boolean).join(' ') || 'Xe chưa khai thông tin'
}

function normalized(text) {
  return text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim()
}

function RequestsList({ requests }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const visible = requests.filter((item) => (
    (status === 'all' || item.assessment.result.status === status) &&
    normalized([item.code, item.customer, item.phone, vehicleName(item)].join(' ')).includes(normalized(query))
  ))

  return (
    <div className={`${styles.panel} ${styles.queuePanel}`}>
      <div className={styles.toolbar}>
        <Input
          aria-label="Tìm yêu cầu bán" placeholder="Tìm mã, xe, khách hàng hoặc số điện thoại"
          prefix={<SearchOutlined />} allowClear size="large" value={query} onChange={(event) => setQuery(event.target.value)}
        />
        <Select aria-label="Lọc theo kết quả sơ bộ" options={filters} size="large" value={status} onChange={setStatus} />
      </div>
      <p className={styles.listCount} role="status">{visible.length} yêu cầu</p>
      {!visible.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có yêu cầu phù hợp">
          <Button onClick={() => { setQuery(''); setStatus('all') }}>Xóa bộ lọc</Button>
        </Empty>
      ) : (
        <div className={styles.requestList}>
          <div className={styles.tableHead} aria-hidden="true">
            <span>Xe / Mã yêu cầu</span><span>Khách hàng</span><span>Kết quả sơ bộ</span><span>Giá mong muốn</span><span>Tiếp nhận</span>
          </div>
          <ul>
            {visible.map((item) => (
              <li key={item.code}>
                <Link className={styles.requestRow} to={ADMIN_PATHS.sellRequest(item.code)} aria-label={`Xem yêu cầu ${item.code}`}>
                  <span className={styles.requestVehicle}>
                    <span className={styles.requestThumb} aria-hidden="true">
                      <Photo photo={item.assessment.draft.photos.front} label="" loading="lazy" />
                    </span>
                    <span><strong>{vehicleName(item)}</strong><small>{item.code}</small></span>
                  </span>
                  <span><strong>{item.customer}</strong><small>{item.phone}</small></span>
                  <span><StatusTag status={item.assessment.result.status} /></span>
                  <span className={styles.requestPrice}>{item.desiredPrice == null ? 'Chưa nhập' : formatPrice(item.desiredPrice)}</span>
                  <span className={styles.requestTime}><Timestamp value={item.receivedAt} /><ArrowRightOutlined aria-hidden="true" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Procurement({ request }) {
  const proposal = procurementFor(request)
  if (!proposal) {
    return (
      <Section title="Đề xuất thu mua" icon={<LockOutlined />}>
        <Alert showIcon type="info" title="Chưa đủ căn cứ thu mua" description="Chưa có dữ liệu đối chiếu cho xe này trong bộ dữ liệu mẫu." />
      </Section>
    )
  }
  const costs = [
    ['Giá bán lại dự kiến', proposal.resale],
    ['Chi phí ngoài giá mua', proposal.cost],
    ['Dự phòng rủi ro', proposal.reserve],
    ['Lợi nhuận mục tiêu', proposal.target],
    ['Lợi nhuận dự kiến tại mức đề xuất', proposal.margin],
  ]
  return (
    <Section title="Đề xuất thu mua" icon={<LockOutlined />} description={proposal.basis} className={styles.proposalPanel}>
      {proposal.excess > 0 && (
        <Alert showIcon type="warning" title="Giá khách mong muốn vượt trần thu mua"
          description={`Cao hơn ${formatPrice(proposal.excess)}. Yêu cầu đã được tiếp nhận để nhân viên trao đổi với khách.`} />
      )}
      <dl className={styles.metrics}>
        <div><dt>Trần thu mua</dt><dd>{formatPrice(proposal.ceiling)}</dd></div>
        <div><dt>Mức đề xuất</dt><dd>{formatPrice(proposal.offer)}</dd></div>
      </dl>
      <dl className={styles.costs}>
        {costs.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{formatPrice(value)}</dd></div>
        ))}
      </dl>
    </Section>
  )
}

function RequestDetail({ request, showProcurement }) {
  const { assessment, customer, phone, desiredPrice, extras, price, receivedAt } = request
  const vehicle = {
    ...assessment.draft.vehicle,
    variant: extras?.variant || assessment.draft.vehicle.variant,
    location: extras?.location || assessment.draft.vehicle.location,
  }
  const photos = { ...assessment.draft.photos, dashboard: extras?.dashboard }
  return (
    <div className={styles.adminDetail}>
      <div className={styles.stack}>
        <Section title="Thông tin xe" icon={<CarOutlined />}>
          <VehicleSummary vehicle={vehicle} />
        </Section>
        <Section title="Ảnh xe" icon={<CameraOutlined />}>
          <PhotoGallery photos={photos} />
        </Section>
        <AssessmentResult assessment={assessment} />
        <details className={styles.answerDetails}>
          <summary>Câu trả lời trên phiếu</summary>
          {policy.groups.map((group) => (
            <div key={group.label} className={styles.summaryBlock}>
              <h3>{group.label}</h3>
              <dl className={styles.costs}>
                {group.criteria.map(({ id, label, onsite }) => (
                  <div key={id}><dt>{label}</dt><dd>{onsite ? 'Kiểm tra trực tiếp' : answerLabels[assessment.draft.answers[id]] || 'Chưa khai'}</dd></div>
                ))}
              </dl>
            </div>
          ))}
        </details>
      </div>
      <div className={styles.stack}>
        <Section title="Thông tin liên hệ" icon={<PhoneOutlined />}>
          <dl className={styles.definitionGrid}>
            <div><dt>Khách hàng</dt><dd>{customer}</dd></div>
            <div><dt>Số điện thoại</dt><dd>{phone}</dd></div>
            <div><dt>Giá khách mong muốn</dt><dd>{desiredPrice == null ? 'Chưa nhập' : formatPrice(desiredPrice)}</dd></div>
            <div><dt>Thời điểm gửi</dt><dd><Timestamp value={receivedAt} /></dd></div>
          </dl>
        </Section>
        {showProcurement && <Procurement request={request} />}
        {price && <PriceCard price={price} />}
      </div>
    </div>
  )
}

function SellRequestsWorkspace({ showProcurement }) {
  const { requestCode } = useParams()
  const [load, setLoad] = useState({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    listLocalSellRequests().then(
      (records) => {
        if (!active) return
        const requests = [...records, ...sampleRequests].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
        setLoad({ status: 'ready', requests })
      },
      () => { if (active) setLoad({ status: 'error' }) },
    )
    return () => { active = false }
  }, [attempt])
  const request = load.requests?.find(({ code }) => requestCode === code)

  return (
    <div className={styles.adminShell}>
      <header className={styles.intro}>
        {requestCode && <Link className={styles.backLink} to={ADMIN_PATHS.sellRequests}><ArrowLeftOutlined /> Danh sách yêu cầu bán</Link>}
        <h1>{requestCode ? 'Chi tiết yêu cầu' : 'Danh sách yêu cầu bán'}</h1>
        {request ? (
          <p className={styles.detailSubtitle}>
            <strong>{request.code}</strong><span>Đã tiếp nhận yêu cầu</span>
          </p>
        ) : !requestCode && <p>Dữ liệu mẫu và yêu cầu bán đã gửi trên trình duyệt này.</p>}
      </header>
      {load.status === 'loading' && <Section title="Đang tải yêu cầu"><Skeleton active /></Section>}
      {load.status === 'error' && (
        <Alert showIcon type="error" title="Không thể tải yêu cầu bán"
          action={<Button onClick={() => { setLoad({ status: 'loading' }); setAttempt(attempt + 1) }}>Thử lại</Button>} />
      )}
      {load.status === 'ready' && (requestCode ? (
        request ? <RequestDetail request={request} showProcurement={showProcurement} /> :
          <Alert type="info" showIcon title="Không tìm thấy yêu cầu bán" />
      ) : <RequestsList requests={load.requests} />)}
    </div>
  )
}

export default function SellRequestsPage() {
  const user = useAuthStore((state) => state.user)
  if (!canReadSellRequests(user)) return <Navigate to={ADMIN_PATHS.overview} replace />
  return <SellRequestsWorkspace showProcurement={canReadProcurement(user)} />
}

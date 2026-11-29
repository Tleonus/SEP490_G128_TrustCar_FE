import { useEffect, useRef, useState } from 'react'
import { Alert, App, Button, Empty, Radio, Select, Skeleton, Tag } from 'antd'
import { ArrowRightOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { ErrorState } from '../../../components/common/StateBlock'
import { formatDate } from '../../../utils/format'
import { getInspectionTemplate } from '../api/inspectionApi'
import { getTemplateProposal, listTemplateProposals } from '../api/inspectionTemplateProposalApi'
import { copyCriteria, PROPOSAL_STATUS } from '../data/templateProposal'
import { TEMPLATE_LABELS } from '../data/inspectionForm'
import { useInspectionAccess } from '../hooks/useInspectionAccess'
import { errorCodeOf, inspectionErrorMessage } from '../utils/inspectionErrors'
import TemplateProposalDialog from '../components/TemplateProposalDialog'
import styles from '../styles/InspectionDetailPage.module.css'
import workspace from '../../../components/common/CpoWorkspace.module.css'

const fuelOptions = Object.entries(TEMPLATE_LABELS).map(([value, label]) => ({ value, label }))
const statuses = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  ...Object.entries(PROPOSAL_STATUS).map(([value, { label }]) => ({ value, label })),
]

function TemplateWorkspace({ access }) {
  const { modal } = App.useApp()
  const [fuel, setFuel] = useState('GASOLINE')
  const [status, setStatus] = useState('ALL')
  const [version, setVersion] = useState(0)
  const [head, setHead] = useState(null)
  const [list, setList] = useState(null)
  const [moreError, setMoreError] = useState(null)
  const [pending, setPending] = useState(false)
  const [openError, setOpenError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const requestLock = useRef(false)
  const listKey = [fuel, status, version].join(':')
  const headKey = [fuel, version].join(':')

  useEffect(() => {
    let active = true
    getInspectionTemplate(fuel)
      .then((template) => { if (active) setHead({ key: headKey, template }) })
      .catch((error) => {
        if (active) setHead({ key: headKey, error: errorCodeOf(error) === 'INSPECTION_TEMPLATE_NOT_AVAILABLE'
          ? 'Chưa có mẫu đang áp dụng cho loại nhiên liệu này.'
          : inspectionErrorMessage(error, 'Không tải được mẫu đang áp dụng.') })
      })
    return () => { active = false }
  }, [fuel, headKey])

  useEffect(() => {
    if (!access.write) return
    let active = true
    listTemplateProposals({ templateKey: fuel, status: status === 'ALL' ? undefined : status })
      .then((result) => { if (active) setList({ key: listKey, ...result }) })
      .catch((error) => {
        if (active) setList({ key: listKey, error: inspectionErrorMessage(error, 'Không tải được các bản đã soạn.') })
      })
    return () => { active = false }
  }, [access.write, fuel, listKey, status])

  const current = head?.key === headKey ? head : null
  const proposals = list?.key === listKey ? list : null
  const refresh = () => {
    setMoreError(null)
    setOpenError(null)
    setVersion((value) => value + 1)
  }

  async function request(work, onError) {
    if (requestLock.current) return
    requestLock.current = true
    setPending(true)
    try {
      await work()
    } catch (error) {
      onError(inspectionErrorMessage(error, 'Không tải được bản soạn.'))
    } finally {
      requestLock.current = false
      setPending(false)
    }
  }

  function loadMore() {
    setMoreError(null)
    return request(async () => {
      const next = await listTemplateProposals({
        templateKey: fuel, status: status === 'ALL' ? undefined : status, before: proposals.nextCursor,
      })
      setList((previous) => previous?.key === listKey ? {
        ...previous, nextCursor: next.nextCursor,
        items: [...new Map([...previous.items, ...next.items].map((item) => [item._id, item])).values()],
      } : previous)
    }, setMoreError)
  }

  function openProposal(id) {
    setOpenError(null)
    return request(async () => setDialog(await getTemplateProposal(id)), setOpenError)
  }

  function createProposal() {
    const { template } = current
    setDialog({
      templateKey: fuel, baseRevision: template.revision, status: 'DRAFT', groups: copyCriteria(template),
    })
  }

  function closeProposal(dirty) {
    if (!dirty) {
      setDialog(null)
      return
    }
    modal.confirm({
      title: 'Đóng bản đang soạn?',
      content: 'Thay đổi bạn chưa lưu sẽ bị mất.',
      okText: 'Đóng bản soạn',
      cancelText: 'Tiếp tục soạn',
      onOk: () => setDialog(null),
    })
  }

  const currentPanel = (
    <section className={styles.card} aria-labelledby="current-template-heading">
      <header className={styles.cardHead}>
        <h2 id="current-template-heading" className={styles.cardTitle}>Mẫu đang áp dụng</h2>
        {current?.template && <div className={styles.templateHeaderActions}>
          <Tag color="blue">Mẫu v{current.template.revision}</Tag>
          {access.write && <Button type="primary" icon={<PlusOutlined />} disabled={pending} onClick={createProposal}>Soạn mẫu mới</Button>}
        </div>}
      </header>
      {!current ? <Skeleton active title={false} paragraph={{ rows: 5 }} /> : current.error ? (
        <Alert showIcon type="warning" title={current.error} />
      ) : current.template ? (
        <ul className={styles.templateCriteria}>
          {copyCriteria(current.template).map((item) => (
            <li key={item.key}>
              <span>{item.label}</span>
              <span className={styles.muted}>{item.required ? 'Bắt buộc' : 'Tùy chọn'}</span>
            </li>
          ))}
        </ul>
      ) : <p className={styles.cardDesc}>Chưa có mẫu đang áp dụng.</p>}
    </section>
  )

  const proposalPanel = access.write ? (
    <section className={styles.card} aria-labelledby="template-proposal-heading">
      <header className={styles.cardHead}>
        <h2 id="template-proposal-heading" className={styles.cardTitle}>Mẫu đã soạn</h2>
        <Select aria-label="Trạng thái mẫu đã soạn" options={statuses} value={status} disabled={pending}
          className={styles.statusFilter} onChange={(value) => { setStatus(value); setMoreError(null); setOpenError(null) }} />
      </header>
      {!proposals ? <Skeleton active title={false} paragraph={{ rows: 3 }} /> : proposals.error ? (
        <Alert showIcon type="error" title={proposals.error} />
      ) : proposals.items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={status === 'ALL' ? 'Bạn chưa soạn mẫu cho loại nhiên liệu này.' : 'Chưa có mẫu phù hợp.'} />
      ) : (
        <ul className={styles.proposalList}>
          {proposals.items.map((item) => {
            const meta = PROPOSAL_STATUS[item.status]
            return <li key={item._id}>
              <div>
                <strong>{TEMPLATE_LABELS[item.templateKey]}</strong>
                <p className={styles.muted}>Mẫu cơ sở v{item.baseRevision}{item.updatedAt ? ' · ' + formatDate(item.updatedAt) : ''}</p>
              </div>
              <Tag color={meta?.color}>{meta?.label ?? item.status}</Tag>
              <Button type="text" icon={<ArrowRightOutlined />} iconPlacement="end" disabled={pending}
                onClick={() => openProposal(item._id)}>Mở bản soạn</Button>
            </li>
          })}
        </ul>
      )}
      {openError && <Alert showIcon type="error" title={openError} />}
      {moreError && <Alert showIcon type="error" title={moreError} />}
      {proposals?.nextCursor && <Button loading={pending} onClick={loadMore}>Xem thêm</Button>}
    </section>
  ) : null

  return (
    <div className={workspace.page}>
      <header className={workspace.header}>
        <div>
          <h1 className={workspace.title}>Mẫu kiểm định</h1>
          <p className={workspace.description}>Cấu hình tiêu chí kiểm định theo loại nhiên liệu.</p>
        </div>
        <div className={workspace.actions}>
          <Button icon={<ReloadOutlined />} onClick={refresh} disabled={pending} loading={!current}>Tải lại</Button>
        </div>
      </header>
      <div className={`${workspace.field} ${styles.fuelControl}`}>
        <span id="inspection-template-fuel" className={styles.fieldLabel}>Loại nhiên liệu</span>
        <Radio.Group aria-labelledby="inspection-template-fuel" options={fuelOptions} value={fuel} disabled={pending}
          optionType="button" buttonStyle="solid" onChange={(event) => setFuel(event.target.value)} />
      </div>
      <div className={styles.templateWorkspace}>
        {currentPanel}
        {proposalPanel}
      </div>

      {dialog && <TemplateProposalDialog key={dialog._id ?? 'new'} initial={dialog} access={access}
        template={current?.template} onRefresh={refresh} onClose={closeProposal}
        onPublished={() => { setDialog(null); refresh() }} />}
    </div>
  )
}

export default function InspectionTemplatesPage() {
  const access = useInspectionAccess()
  if (access.loading) return <div className={workspace.page}><section className={styles.card}><Skeleton active paragraph={{ rows: 5 }} /></section></div>
  if (access.error) return <ErrorState message={access.error} onRetry={access.retry} />
  if (!access.read) return <Alert type="warning" showIcon title="Tài khoản chưa có quyền xem mẫu kiểm định." />
  return <TemplateWorkspace access={access} />
}

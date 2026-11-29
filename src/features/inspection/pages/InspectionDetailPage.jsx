import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Alert, App, Button, Collapse, Skeleton, Tag, Typography } from 'antd'
import { ArrowLeftOutlined, PlayCircleOutlined, SaveOutlined, SendOutlined } from '@ant-design/icons'
import { ADMIN_PATHS } from '../../../router/paths'
import { formatMileage } from '../../../utils/format'
import { ErrorState } from '../../../components/common/StateBlock'
import { useInspectionAccess } from '../hooks/useInspectionAccess'
import { useInspectionDraft } from '../hooks/useInspectionDraft'
import { inspectionPath } from '../data/inspectionForm'
import { CRITERIA_LABEL, INSPECTION_RESULT_META, INSPECTION_STATUS_META } from '../constants/inspectionConstants'
import CriteriaInspectionForm from '../components/CriteriaInspectionForm'
import InspectionCarSummary from '../components/InspectionCarSummary'
import InspectionFormGroups from '../components/InspectionFormGroups'
import ChecklistGroupPanel from '../components/ChecklistGroupPanel'
import OverviewPhotos from '../components/OverviewPhotos'
import PhotoUploader from '../components/PhotoUploader'
import SubmitReadiness from '../components/SubmitReadiness'
import VehicleInfoForm from '../components/VehicleInfoForm'
import styles from '../styles/InspectionDetailPage.module.css'

function InspectionSkeleton() {
  return <div className={styles.page} aria-busy="true" aria-label="Đang tải hồ sơ kiểm định">
    <section className={styles.card}><Skeleton active paragraph={{ rows: 2 }} /></section>
    <section className={styles.card}><Skeleton active paragraph={{ rows: 5 }} /></section>
  </div>
}

function CurrentCertificate({ work }) {
  const { certificate } = work
  if (!work.car && !work.record) return null
  return (
    <section className={styles.currentCertificate} aria-label="Chứng nhận hiện hành">
      <header>
        <h2>Chứng nhận hiện hành</h2>
        {Number.isSafeInteger(certificate.value?.templateRevision) && <Tag color="blue">CPO v{certificate.value.templateRevision}</Tag>}
      </header>
      {certificate.loading ? <Skeleton title={false} paragraph={{ rows: 1 }} /> : certificate.error ? (
        <div className={styles.reference}>
          <p className={styles.cardDesc}>{certificate.error}</p>
          <Button size="small" loading={work.action === 'certificate'} disabled={Boolean(work.action || work.uploading)} onClick={work.refreshCertificate}>Thử lại</Button>
        </div>
      ) : certificate.value ? (
        <Link className={styles.certificateLink} to={inspectionPath(certificate.value.inspectionId)}>{certificate.value.cpoCertificateId}</Link>
      ) : <p className={styles.cardDesc}>Chưa cấp</p>}
    </section>
  )
}

function InspectionResult({ record, criteria }) {
  if (!record || (criteria && !record.result)) return null
  if (!record.result && !record.criteria && record.odo == null && !record.notes) return null
  const result = INSPECTION_RESULT_META[record.result]
  return (
    <section className={styles.card} aria-label="Kết quả kiểm định">
      <header className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Kết quả kiểm định</h2>
        {result && <Tag color={result.color}>{result.label}</Tag>}
      </header>
      {record.cpoCertificateId && <p className={styles.cardDesc}>Mã chứng nhận CPO <strong>{record.cpoCertificateId}</strong></p>}
      {!criteria && record.odo != null && <p className={styles.cardDesc}>Số km thực đo {formatMileage(record.odo)}</p>}
      {!criteria && record.notes && <p className={styles.criterionNote}>{record.notes}</p>}
      {!criteria && record.criteria && <ul className={styles.criteriaResult}>
        {Object.entries(CRITERIA_LABEL).map(([key, label]) => typeof record.criteria?.[key] === 'boolean' && (
          <li key={key}><span>{label}</span><Tag color={record.criteria[key] ? 'success' : 'error'}>{record.criteria[key] ? 'Đạt' : 'Không đạt'}</Tag></li>
        ))}
      </ul>}
    </section>
  )
}

function InspectionEditor({ carId, inspectionId, permissions }) {
  const navigate = useNavigate()
  const work = useInspectionDraft({ carId, inspectionId, permissions })
  const { message, modal } = App.useApp()
  const [group, setGroup] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const { record, car, form, state, checklist, action } = work
  const busy = Boolean(action || work.uploading)
  const issues = work.serverIssues.length ? work.serverIssues : work.violations
  const statusMeta = INSPECTION_STATUS_META[record?.status]
  const revision = record?.templateRevision ?? form?.revision
  const canRebase = work.criteria && record?.status === 'DRAFT'
  const refreshable = ['FORM_REVISION_CONFLICT', 'INSPECTION_LOCKED', 'INVALID_CAR_STATUS']
  const link = record ? new URL(inspectionPath(record._id), window.location.origin).href : null

  function jump(key) {
    if (!key) return
    setGroup(key)
    document.getElementById('inspection-criteria')?.scrollIntoView({ block: 'start' })
  }

  async function save() {
    if (await work.save()) message.success('Đã lưu nháp.')
  }

  async function submit() {
    const verdict = await work.submit()
    if (!verdict) return
    if (verdict.status === 'PENDING_APPROVAL') {
      message.warning('Phiếu đã vào hàng chờ của phiên bản backend trước.')
    } else if (verdict.result === 'PASSED' && verdict.car?.status === 'AVAILABLE') {
      message.success('Xe đạt, đã cấp CPO và đăng lên danh mục.')
    } else if (verdict.result === 'FAILED') {
      message.warning('Đã chốt phiếu. Kết quả kiểm định không đạt.')
    } else {
      message.success('Đã chốt kết quả kiểm định.')
    }
  }

  function confirmSubmit() {
    modal.confirm({
      title: 'Nộp phiếu kiểm định?',
      content: 'Hệ thống sẽ chốt kết quả. Nếu đạt, xe được cấp CPO và đăng lên danh mục công khai.',
      okText: 'Nộp phiếu',
      cancelText: 'Quay lại',
      onOk: submit,
    })
  }

  function reload() {
    if (work.isDirty && !canRebase) {
      modal.confirm({
        title: 'Tải lại biên bản',
        content: 'Phần đang sửa trên màn hình sẽ được thay bằng bản đã lưu trên máy chủ.',
        okText: 'Tải lại', cancelText: 'Tiếp tục xem', onOk: work.reload,
      })
    } else void work.reload()
  }

  if (work.loading) return <InspectionSkeleton />
  if (work.loadError) return <ErrorState message={work.loadError} onRetry={work.retry} />

  return (
    <div className={styles.page}>
      <nav className={styles.breadcrumb} aria-label="Đường dẫn">
        <Link to={ADMIN_PATHS.inspection}><ArrowLeftOutlined /> Kiểm định xe</Link>
      </nav>
      <InspectionCarSummary car={car ?? { _id: carId }} templateKey={record?.templateKey}>
        <div className={styles.summaryFooter}>
          {record && (
            <section className={styles.recordPanel} aria-label="Thông tin biên bản">
              <div className={styles.recordHeading}>
                <h2>Phiếu kiểm định</h2>
                {Number.isSafeInteger(revision) && <Tag color="blue">Mẫu v{revision}</Tag>}
                <Tag color={statusMeta?.color ?? 'default'}>{statusMeta?.label ?? record.status}</Tag>
              </div>
              <div className={styles.recordLinks}>
                <Typography.Text copyable={{ text: record._id, tooltips: ['Sao chép mã phiếu', 'Đã sao chép'] }}>
                  Mã phiếu <span className={styles.recordId}>{record._id}</span>
                </Typography.Text>
                <Typography.Text copyable={{ text: link, tooltips: ['Sao chép đường dẫn', 'Đã sao chép'] }}>Liên kết phiếu</Typography.Text>
              </div>
            </section>
          )}
          <CurrentCertificate work={work} />
        </div>
      </InspectionCarSummary>

      {!record && (
        <section className={styles.startCard}>
          <h2 className={styles.cardTitle}>Biên bản kiểm định CPO</h2>
          {work.missingOpenInspection ? <Alert showIcon type="warning" title="Xe đang kiểm định nhưng chưa tìm thấy phiếu mở." /> : <p className={styles.cardDesc}>
            {work.canStart
              ? work.reinspection ? 'Xe giữ chứng nhận hiện hành cho đến khi nộp phiếu tái kiểm định đạt.' : 'Mẫu được chọn theo loại nhiên liệu của xe.'
              : work.reinspection && work.currentTemplate?.format !== 'CRITERIA' && permissions.write
                ? 'Tái kiểm định cần mẫu tiêu chí đang áp dụng cho loại nhiên liệu của xe.'
                : 'Dùng mã hoặc đường dẫn phiếu để xem hồ sơ đã lập.'}
          </p>}
          {work.templateError && <Alert showIcon type="warning" title={work.templateError}
            action={<Button size="small" onClick={work.reload}>Thử lại</Button>} />}
          {work.canStart && <Button type="primary" icon={<PlayCircleOutlined />} loading={action === 'start'}
            onClick={() => work.start((id) => navigate(inspectionPath(id)))}>
            {work.reinspection || car?.status === 'REJECTED' ? 'Kiểm định lại' : 'Bắt đầu kiểm định'}
          </Button>}
          {!work.canStart && <Link to={ADMIN_PATHS.inspection}>Tra cứu mã biên bản</Link>}
        </section>
      )}

      {work.error && (
        <Alert showIcon type="error" title={work.error.message}
          action={refreshable.includes(work.error.code)
            ? <Button onClick={reload} loading={action === 'reload'}>Tải lại hồ sơ</Button> : undefined} />
      )}

      {record?.status === 'PENDING_APPROVAL' && <Alert type="info" showIcon title="Chờ xử lý phiếu cũ"
        description="Phiếu đã nộp theo luồng trước và hiện chỉ xem được. Cần trả phiếu về nháp trước khi kiểm định viên nộp lại." />}
      {record?.status === 'DRAFT' && record.rejectedReason && <Alert type="warning" showIcon title="Biên bản đã được trả lại" description={record.rejectedReason} />}
      {work.restored && <Alert type="info" showIcon title="Đã khôi phục phần đang soạn trong phiên này." />}
      {record?.status === 'DRAFT' && !form && (
        <Alert type="warning" showIcon title="Biên bản chưa có biểu mẫu đang áp dụng"
          description="Quản trị viên cần gán mẫu phù hợp trước khi tiếp tục soạn hoặc nộp." />
      )}

      <InspectionResult record={record} criteria={work.criteria} />
      {record?.result === 'FAILED' && car?.status === 'REJECTED' && permissions.write && (
        <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => navigate(`${ADMIN_PATHS.inspection}/${car._id}`)}>
          Kiểm định lại
        </Button>
      )}
      {state && work.criteria && <CriteriaInspectionForm work={work} disabled={Boolean(action)} />}
      {state && form && !work.criteria && (
        <>
          <VehicleInfoForm car={car} confirmed={state.vehicleInfo.confirmed} original={record.vehicleInfo?.original}
            disabled={!work.canEdit || Boolean(action)} onChange={work.setVehicleField} />
          <OverviewPhotos value={state.overviewPhotos} onChange={work.setOverviewPhoto}
            uploadEvidence={work.uploadEvidence} disabled={!work.canEdit || Boolean(action)} />
          <section className={styles.card} id="inspection-criteria">
            <header className={styles.cardHead}><h2 className={styles.cardTitle}>Nội dung kiểm định</h2></header>
            <InspectionFormGroups checklist={checklist} state={state} disabled={!work.canEdit || busy}
              issues={issues} activeGroup={group ?? checklist[0]?.key} setActiveGroup={setGroup}
              setAnswer={work.setAnswer} changeGroup={work.changeGroup} uploadEvidence={work.uploadEvidence} />
          </section>
        </>
      )}
      {record && !form && record.evidenceImages?.length > 0 && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Ảnh bằng chứng lưu trữ</h2>
          <PhotoUploader photos={record.evidenceImages} max={record.evidenceImages.length} disabled />
        </section>
      )}
      {record?.status === 'SUBMITTED' && !form && record.groups?.length > 0 && state && (
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Chi tiết biên bản lưu trữ</h2>
          <Collapse items={checklist.filter(({ key }) => record.groups.some(({ groupKey }) => key === groupKey)).map((definition) => ({
            key: definition.key,
            label: definition.label,
            children: <ChecklistGroupPanel groupDef={definition}
              group={state.groups.find(({ groupKey }) => groupKey === definition.key)} disabled />,
          }))} />
        </section>
      )}

      {!work.criteria && (work.canEdit || work.canSubmit) && (
        <SubmitReadiness violations={issues} checklist={checklist}
          onJump={jump} expanded={expanded} onToggleExpanded={() => setExpanded(!expanded)} />
      )}

      {(work.canEdit || work.canSubmit) && (
        <div className={styles.actionBar}>
          <span className={styles.actionNote} role="status">
            {work.uploading ? 'Đang tải ảnh bằng chứng…' : work.isDirty ? 'Có thay đổi chưa lưu.'
              : work.criteria && work.violations.length > 0 ? 'Còn thiếu số km hoặc tiêu chí bắt buộc.' : 'Phiếu đã lưu.'}
          </span>
          <div className={styles.actionButtons}>
            {work.canEdit && <Button icon={<SaveOutlined />} disabled={busy || !work.isDirty || work.saveBlocked} loading={action === 'save'} onClick={save}>Lưu nháp</Button>}
            {work.canSubmit && <Button type="primary" icon={<SendOutlined />} disabled={busy || work.violations.length > 0}
              loading={action === 'submit'} onClick={confirmSubmit}>Nộp phiếu</Button>}
          </div>
        </div>
      )}

    </div>
  )
}

export default function InspectionDetailPage() {
  const { carId, inspectionId } = useParams()
  const permissions = useInspectionAccess()
  if (permissions.loading) return <InspectionSkeleton />
  if (permissions.error) return <ErrorState message={permissions.error} onRetry={permissions.retry} />
  if (!permissions.read) return <Alert type="warning" showIcon title="Tài khoản chưa có quyền xem phiếu kiểm định." />
  return <InspectionEditor key={inspectionId ?? carId} carId={carId} inspectionId={inspectionId} permissions={permissions} />
}

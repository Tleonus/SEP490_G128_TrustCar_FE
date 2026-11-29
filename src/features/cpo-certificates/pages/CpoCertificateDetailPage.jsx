import { useState } from 'react'
import { Alert, App, Button, Card, Skeleton, Tag } from 'antd'
import { ArrowLeftOutlined, DownloadOutlined, ExportOutlined } from '@ant-design/icons'
import { Link, useParams } from 'react-router-dom'
import { ADMIN_PATHS } from '../../../router/paths'
import { publishLegacyCpoCar } from '../../inspection/api/inspectionApi'
import { getInspectionCarTitle } from '../../inspection/data/inspectionVehicle'
import { inspectionPath } from '../../inspection/data/inspectionForm'
import { useInspectionAccess } from '../../inspection/hooks/useInspectionAccess'
import { inspectionErrorMessage } from '../../inspection/utils/inspectionErrors'
import { getPublicCertificatePdf } from '../api/cpoCertificateApi'
import CertificateErrorState from '../components/CertificateErrorState'
import CertificateStatusTag from '../components/CertificateStatusTag'
import { CERT_CAR_STATUS_LABEL } from '../constants/cpoCertificateConstants'
import CertificateReportBody from '../components/CertificateReportBody'
import QrCodePanel from '../components/QrCodePanel'
import { useCertificateDetail } from '../hooks/useCertificateQueries'
import { downloadFile } from '../utils/qrEngine'
import { buildPublicCarUrl, getConfiguredPublicBaseUrl } from '../utils/qrTargetUrl'
import styles from '../styles/CpoCertificateDetailPage.module.css'
import workspace from '../../../components/common/CpoWorkspace.module.css'

const LIST_PATH = ADMIN_PATHS.cpoCertificates

/** Chi tiết chứng nhận hiện hành và tài liệu công khai nếu xe đủ điều kiện. */
export default function CpoCertificateDetailPage() {
  const { carId } = useParams()
  const { data, loading, error, reload } = useCertificateDetail(carId)
  const access = useInspectionAccess()
  const { message, modal } = App.useApp()
  const [downloading, setDownloading] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const back = (
    <Link to={LIST_PATH} className={styles.back}>
      <ArrowLeftOutlined /> Danh sách chứng nhận
    </Link>
  )

  if (loading) {
    return (
      <div className={workspace.page} aria-busy="true">
        {back}
        <Skeleton active paragraph={{ rows: 2 }} />
        <div className={styles.layout}>
          <Card><Skeleton active paragraph={{ rows: 10 }} /></Card>
          <Card><Skeleton.Image active className={styles.qrSkeleton} /></Card>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={workspace.page}>
        {back}
        <CertificateErrorState error={error} onRetry={reload} backTo={LIST_PATH} />
      </div>
    )
  }

  const { summary, report, current } = data
  const publicKey = summary.vehicleCode || summary.carId
  const publicUrl = summary.isActive !== false && summary.carStatus === 'AVAILABLE'
    ? buildPublicCarUrl({ baseUrl: getConfiguredPublicBaseUrl(), carId: publicKey })
    : null
  const vehicle = report?.vehicle ?? summary.vehicle
  const vehicleTitle = `${getInspectionCarTitle(vehicle)} ${vehicle?.year ?? ''}`.trim()
  const certificateId = summary.certificateId
  const inspectionVehiclePath = `${ADMIN_PATHS.inspection}/${encodeURIComponent(summary.carId)}`
  const canReinspect = access.read && access.write && summary.isActive !== false &&
    ['APPROVED_CPO', 'AVAILABLE'].includes(summary.carStatus)
  const canPublishLegacy = access.submit && summary.isActive !== false && summary.carStatus === 'APPROVED_CPO'
  const hasActions = report || publicUrl || canReinspect || canPublishLegacy || (access.read && current.inspectionId)

  async function downloadPdf() {
    setDownloading(true)
    try {
      const pdf = await getPublicCertificatePdf(summary.carId)
      downloadFile(pdf, `chung-nhan-${certificateId}.pdf`)
    } catch {
      message.error('Không tải được PDF chứng nhận. Hãy tải lại hồ sơ và thử lại.')
    } finally {
      setDownloading(false)
    }
  }

  function confirmPublishLegacy() {
    modal.confirm({
      title: 'Mở bán xe đã có CPO?',
      content: 'Xe đã được cấp chứng nhận và sẽ xuất hiện trên danh mục công khai.',
      okText: 'Mở bán',
      cancelText: 'Quay lại',
      async onOk() {
        setPublishing(true)
        try {
          await publishLegacyCpoCar(summary.carId)
          message.success('Đã mở bán xe.')
          reload()
        } catch (error) {
          message.error(inspectionErrorMessage(error, 'Không mở bán được xe.'))
        } finally {
          setPublishing(false)
        }
      },
    })
  }

  return (
    <div className={workspace.page}>
      {back}
      <header className={`${workspace.surface} ${styles.header}`}>
        <div>
          <h1 className={workspace.title}>{vehicleTitle || 'Chi tiết chứng nhận'}</h1>
          <div className={styles.headerMeta}>
            <span className={styles.code}>{certificateId}</span>
            {Number.isSafeInteger(current.templateRevision) && <Tag color="processing">CPO v{current.templateRevision}</Tag>}
          </div>
        </div>
        <CertificateStatusTag status={summary.carStatus} />
      </header>

      <div className={styles.layout}>
        <div className={styles.mainCol}>
          {report ? (
            <CertificateReportBody report={report} vehicleCode={summary.vehicleCode} audience="staff" />
          ) : (
            // BE chỉ trả báo cáo công khai cho xe APPROVED_CPO/AVAILABLE; chưa có API nội bộ cho các trạng thái khác.
            <Alert
              type="info"
              showIcon
              title="Báo cáo công khai hiện chưa khả dụng"
              description={`Trạng thái xe: ${CERT_CAR_STATUS_LABEL[summary.carStatus] || summary.carStatus}.`}
            />
          )}
        </div>

        <aside className={styles.sideCol}>
          {hasActions && (
            <Card title="Tài liệu và hồ sơ" size="small">
              <div className={styles.documentActions}>
                {report && <Button onClick={downloadPdf} loading={downloading} icon={<DownloadOutlined />} block>Tải PDF</Button>}
                {publicUrl && <Button icon={<ExportOutlined />} href={publicUrl} target="_blank" rel="noopener noreferrer" block>Mở trang xe</Button>}
                {access.read && current.inspectionId && <Link to={inspectionPath(current.inspectionId)}>Xem phiếu cấp CPO</Link>}
                {canReinspect && <Link to={inspectionVehiclePath}>Kiểm định lại xe</Link>}
                {canPublishLegacy && <Button type="primary" onClick={confirmPublishLegacy} loading={publishing} block>Mở bán xe</Button>}
              </div>
            </Card>
          )}
          <Card title="Tem xác minh" size="small">
            <QrCodePanel
              verificationPath={current.verificationPath}
              certificateId={certificateId}
              vehicleTitle={vehicleTitle}
            />
          </Card>
        </aside>
      </div>
    </div>
  )
}

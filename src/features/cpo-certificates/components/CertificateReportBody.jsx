import { Card, Empty } from 'antd'
import CertificateGroupResults, { PhotoGrid } from './CertificateGroupResults'
import CertifiedVehicleInfo from './CertifiedVehicleInfo'
import { REPORT_LEVEL } from '../constants/cpoCertificateConstants'
import styles from '../styles/CpoCertificateDetailPage.module.css'

const OVERVIEW_LABELS = { FRONT: 'Phía trước', REAR: 'Phía sau', LEFT: 'Bên trái', RIGHT: 'Bên phải' }


/**
 * Nội dung báo cáo chứng nhận, dùng chung cho trang quản trị và SCR-M05 công khai.
 *
 * @param {{
 *   report: import('../constants/cpoCertificateConstants').PublicInspectionReport,
 *   vehicleCode: string|null,
 *   audience?: 'staff'|'public',
 *   forPrint?: boolean,
 * }} props
 *   audience: "public" ẩn loại báo cáo nội bộ và dùng câu chữ cho khách.
 *   forPrint: ảnh tải ngay (không lazy) để bản in có đủ ảnh.
 */
export default function CertificateReportBody({ report, vehicleCode, audience = 'staff', forPrint = false }) {
  const showEvidence = audience === 'staff'
  const overview =
    showEvidence && report.level === REPORT_LEVEL.FULL ? Object.entries(report.overviewPhotos || {}).filter(([, src]) => src) : []
  const minimal = report.level === REPORT_LEVEL.MINIMAL

  return (
    <div className={styles.reportBody}>
      <Card title="Thông tin xe xác nhận" size={forPrint ? 'small' : undefined}>
        <CertifiedVehicleInfo report={report} vehicleCode={vehicleCode} showLevel={audience === 'staff'} />
      </Card>

      {overview.length > 0 && (
        <Card title="Ảnh tổng quan" size={forPrint ? 'small' : undefined}>
          <div className={styles.overviewGrid}>
            {overview.map(([position, src]) => (
              <figure key={position} className={styles.overviewItem}>
                <PhotoGrid photos={[src]} alt={`Ảnh ${OVERVIEW_LABELS[position] || position}`} forPrint={forPrint} />
                <figcaption>{OVERVIEW_LABELS[position] || position}</figcaption>
              </figure>
            ))}
          </div>
        </Card>
      )}

      <Card title="Tiêu chí kiểm định đã đạt" size={forPrint ? 'small' : undefined}>
        {report.groups?.length ? <CertificateGroupResults groups={report.groups} level={report.level}
          forPrint={forPrint} showEvidence={showEvidence} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có tiêu chí để hiển thị." />}
      </Card>

      {showEvidence && minimal && report.photos?.length > 0 && (
        <Card title="Ảnh kiểm định" size={forPrint ? 'small' : undefined}>
          <PhotoGrid photos={report.photos} alt="Ảnh kiểm định" forPrint={forPrint} />
        </Card>
      )}

      {report.scopeNote && <p className={styles.scope}>{report.scopeNote}</p>}
    </div>
  )
}

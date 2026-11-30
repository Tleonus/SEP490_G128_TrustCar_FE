import { useRef, useState } from 'react'
import { Alert, Button, Modal } from 'antd'
import { FilePdfOutlined, SafetyCertificateFilled } from '@ant-design/icons'
import { formatDate } from '../../../utils/format'
import { getPublicCertificatePdf } from '../api/cpoCertificateApi'
import CertificateReportBody from './CertificateReportBody'
import styles from '../styles/PublicCertificate.module.css'

export default function PublicCertificateModal({ open, onClose, report, carKey, vehicleCode }) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState(null)
  const pending = useRef(false)

  async function download() {
    if (pending.current) return
    pending.current = true
    setDownloading(true)
    setError(null)
    try {
      const pdf = await getPublicCertificatePdf(carKey)
      const url = URL.createObjectURL(pdf)
      const link = document.createElement('a')
      link.href = url
      link.download = 'chung-nhan-' + (report.certificateId || 'cpo') + '.pdf'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError('Không tải được chứng nhận PDF. Vui lòng thử lại.')
    } finally {
      pending.current = false
      setDownloading(false)
    }
  }

  return (
    <Modal
      open={open}
      onCancel={() => { setError(null); onClose() }}
      title={<div className={styles.modalHeading}>
        <span className={styles.badge}><SafetyCertificateFilled /> TrustCar chứng nhận</span>
        <span className={styles.modalCode}>{report.certificateId}</span>
        <span className={styles.modalIssued}>Cấp ngày {formatDate(report.issuedAt)}</span>
      </div>}
      width={880}
      centered
      styles={{ body: { maxHeight: 'min(65dvh, 650px)', overflowY: 'auto' } }}
      destroyOnHidden
      footer={<div className={styles.modalFooter}>
        <Button size="large" onClick={() => { setError(null); onClose() }} className={styles.touch}>Đóng</Button>
        <Button size="large" type="primary" icon={<FilePdfOutlined />} onClick={download}
          loading={downloading} className={styles.touch}>Tải chứng nhận PDF</Button>
      </div>}
    >
      {error && <Alert type="error" showIcon title={error} />}
      <CertificateReportBody report={report} vehicleCode={vehicleCode} audience="public" />
    </Modal>
  )
}

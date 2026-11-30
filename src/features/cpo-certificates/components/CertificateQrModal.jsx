import { Modal, Skeleton } from 'antd'
import { getInspectionCarTitle } from '../../inspection/data/inspectionVehicle'
import QrCodePanel from './QrCodePanel'
import CertificateErrorState from './CertificateErrorState'
import { useCertificateVerification } from '../hooks/useCertificateQueries'

function CertificateQr({ carId }) {
  const { data, loading, error, reload } = useCertificateVerification(carId)
  if (loading) return <Skeleton active aria-label="Đang tải chứng nhận" />
  if (error) return <CertificateErrorState error={error} onRetry={reload} />
  const { current, summary } = data
  return <QrCodePanel
    verificationPath={current.verificationPath}
    certificateId={summary.certificateId}
    vehicleTitle={`${getInspectionCarTitle(summary.vehicle)} ${summary.vehicle?.year ?? ''}`.trim()}
  />
}

/** Modal QR mở từ danh sách. @param {{ certificate: import('../constants/cpoCertificateConstants').CertificateListItem|null, onClose: () => void }} props */
export default function CertificateQrModal({ certificate, onClose }) {
  return (
    <Modal open={Boolean(certificate)} onCancel={onClose} footer={null} title="Mã QR chứng nhận" width={400} destroyOnHidden centered>
      {certificate && <CertificateQr key={certificate.carId} carId={certificate.carId} />}
    </Modal>
  )
}

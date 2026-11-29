import { useMemo, useState } from 'react'
import { Alert, App, Button, Skeleton, Typography } from 'antd'
import { CopyOutlined, DownloadOutlined, PrinterOutlined } from '@ant-design/icons'
import { buildVerificationUrl, getConfiguredPublicBaseUrl } from '../utils/qrTargetUrl'
import { buildQrFileName } from '../utils/qrEligibility'
import { copyText, downloadFile } from '../utils/qrEngine'
import { useQrCode } from '../hooks/useQrCode'
import CertificatePrintLabel from './CertificatePrintLabel'
import styles from '../styles/QrCodePanel.module.css'

/**
 * Module QR dùng chung: xem trước, tải PNG/SVG, sao chép liên kết, in tem.
 * QR chứa đường dẫn xác minh do backend trả cùng chứng nhận hiện hành.
 */
export default function QrCodePanel({ verificationPath, certificateId, vehicleTitle = '' }) {
  const { message } = App.useApp()
  const [printing, setPrinting] = useState(false)
  const targetUrl = useMemo(
    () => buildVerificationUrl({ baseUrl: getConfiguredPublicBaseUrl(), verificationPath }),
    [verificationPath],
  )
  const qr = useQrCode(targetUrl)
  const ready = Boolean(targetUrl && qr.pngDataUrl && qr.svg)

  async function handleCopy() {
    try {
      await copyText(targetUrl)
      message.success('Đã sao chép liên kết.')
    } catch {
      message.error('Trình duyệt không cho phép sao chép. Hãy chọn và sao chép liên kết thủ công.')
    }
  }

  if (!verificationPath) {
    return (
      <div className={styles.panel}>
        <Alert type="info" showIcon title="Chứng nhận chưa có mã xác minh để in QR." />
      </div>
    )
  }

  if (!targetUrl) {
    return (
      <div className={styles.panel}>
        <Alert
          type="error"
          showIcon
          title="Không tạo được đường dẫn xác minh."
        />
      </div>
    )
  }

  return (
    <div className={styles.panel}>
      <div className={styles.preview}>
        {qr.loading && <Skeleton.Image active className={styles.qrSkeleton} />}
        {qr.error && <Alert type="error" showIcon title={qr.error} />}
        {ready && <img src={qr.svgDataUrl} alt={`Mã QR của chứng nhận ${certificateId}`} className={styles.qrImage} />}
      </div>
      <div className={styles.code}>{certificateId}</div>
      <Typography.Paragraph className={styles.url} copyable={false} ellipsis={{ rows: 2, tooltip: targetUrl }}>
        {targetUrl}
      </Typography.Paragraph>
      <Actions
        disabled={!ready}
        onPng={() => downloadFile(qr.pngDataUrl, buildQrFileName(certificateId, 'png'))}
        onSvg={() => downloadFile(new Blob([qr.svg], { type: 'image/svg+xml' }), buildQrFileName(certificateId, 'svg'))}
        onCopy={handleCopy}
        onPrint={() => setPrinting(true)}
      />
      {printing && ready && (
        <CertificatePrintLabel
          qrSvgDataUrl={qr.svgDataUrl}
          certificateId={certificateId}
          vehicleTitle={vehicleTitle}
          onDone={() => setPrinting(false)}
        />
      )}
    </div>
  )
}

function Actions({ disabled, onPng, onSvg, onCopy, onPrint }) {
  return (
    <div className={styles.actions}>
      <Button type="primary" icon={<PrinterOutlined />} disabled={disabled} onClick={onPrint} className={styles.printAction}>
        In tem
      </Button>
      <Button icon={<DownloadOutlined />} disabled={disabled} onClick={onPng} className={styles.action}>
        Tải PNG
      </Button>
      <Button icon={<DownloadOutlined />} disabled={disabled} onClick={onSvg} className={styles.action}>
        Tải SVG
      </Button>
      <Button icon={<CopyOutlined />} disabled={disabled} onClick={onCopy} className={styles.copyAction} aria-label="Sao chép liên kết xác minh">
        Sao chép liên kết
      </Button>
    </div>
  )
}

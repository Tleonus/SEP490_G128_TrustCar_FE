import { Alert, Button, Input } from 'antd'
import {
  ArrowLeftOutlined, CheckCircleOutlined, EnvironmentOutlined, ExportOutlined, LinkOutlined,
  MessageOutlined, PhoneOutlined, SendOutlined,
} from '@ant-design/icons'
import { useContactInfo } from '../../config/contactInfo'
import { policy } from './sellCarMock'
import { Field, Section, Timestamp } from './SellCarCommon'
import styles from './SellCar.module.css'

function externalUrl(value) {
  return /^https?:\/\//i.test(value) ? value : null
}

function Channels({ scenario }) {
  const contact = useContactInfo()
  const configured = {
    phone: { label: 'Gọi showroom', text: contact.phoneDisplay, href: contact.phone && contact.phoneHref, icon: <PhoneOutlined /> },
    zalo: { label: 'Zalo', text: 'Nhắn tin qua Zalo', href: externalUrl(contact.zaloUrl), icon: <MessageOutlined /> },
    messenger: { label: 'Messenger', text: 'Nhắn tin qua Facebook', href: externalUrl(contact.messengerUrl), icon: <LinkOutlined /> },
    visit: { label: 'Đến showroom', text: contact.showroomAddress, href: externalUrl(contact.directionsUrl), icon: <EnvironmentOutlined /> },
  }
  const channels = scenario === 'noChannels' ? [] : policy.channelKeys.map((key) => configured[key]).filter((channel) => channel?.href)

  return (
    <Section title="Liên hệ showroom" icon={<PhoneOutlined />} description={contact.showroomName}>
      {channels.length ? (
        <div className={styles.channels}>
          {channels.map(({ label, text, href, icon }) => {
            const opensTab = !href.startsWith('tel:')
            return (
              <a key={label} href={href} target={opensTab ? '_blank' : undefined} rel={opensTab ? 'noreferrer' : undefined}>
                <span className={styles.sectionIcon} aria-hidden="true">{icon}</span>
                <span><strong>{label}</strong><small>{text}</small></span>
                <ExportOutlined aria-hidden="true" />
              </a>
            )
          })}
        </div>
      ) : <Alert showIcon type="info" title="Kênh trực tiếp chưa khả dụng" />}
    </Section>
  )
}

export default function SellContact({
  scenario, contact, errors, sendError, sending, receipt, onChange, onSend, onBack, hasPrice,
}) {
  if (receipt) {
    return (
      <div className={styles.stack}>
        <Section title="Đã tiếp nhận yêu cầu" icon={<CheckCircleOutlined />} className={styles.receiptPanel}
          description="Bạn có thể dùng mã yêu cầu để đối chiếu trong bản thử nghiệm.">
          <dl className={styles.definitionGrid}>
            <div><dt>Mã yêu cầu</dt><dd className={styles.receiptCode}>{receipt.code}</dd></div>
            <div><dt>Thời điểm gửi</dt><dd><Timestamp value={receipt.receivedAt} /></dd></div>
          </dl>
        </Section>
        <Button className={styles.backButton} size="large" icon={<ArrowLeftOutlined />} onClick={onBack}>Kết quả sơ bộ</Button>
      </div>
    )
  }

  const acceptsRequests = policy.acceptsRequests && scenario !== 'intakeClosed'
  return (
    <div className={styles.stack}>
      <Channels scenario={scenario} />
      {acceptsRequests ? (
        <form noValidate onSubmit={onSend}>
          <Section title="Gửi yêu cầu bán" icon={<SendOutlined />}
            description={hasPrice ? 'Để lại số điện thoại để showroom có thể liên hệ về xe của bạn.' : 'Bạn có thể gửi yêu cầu ngay khi chưa có giá tham khảo.'}>
            <div className={styles.fieldGrid}>
              <Field label="Số điện thoại" id="sell-phone" required error={errors.phone}>
                <Input
                  id="sell-phone" size="large" type="tel" inputMode="tel" placeholder="VD 0900000081"
                  value={contact.phone} maxLength={24} disabled={sending} aria-required="true"
                  aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'sell-phone-error' : undefined}
                  status={errors.phone ? 'error' : undefined} onChange={(event) => onChange('phone', event.target.value)}
                />
              </Field>
              <Field label="Giá mong muốn (không bắt buộc)" id="sell-desired-price" error={errors.desiredPrice}>
                <Input
                  id="sell-desired-price" size="large" inputMode="numeric" suffix="₫" placeholder="VD 450.000.000"
                  value={contact.desiredPrice} maxLength={20} disabled={sending}
                  aria-invalid={Boolean(errors.desiredPrice)} aria-describedby={errors.desiredPrice ? 'sell-desired-price-error' : undefined}
                  status={errors.desiredPrice ? 'error' : undefined} onChange={(event) => onChange('desiredPrice', event.target.value)}
                />
              </Field>
            </div>
            {sendError && (
              <Alert
                className={styles.notice} showIcon type="warning" title="Gửi yêu cầu bị gián đoạn"
                description="Thông tin bạn nhập vẫn được giữ. Thử lại để nhận biên nhận nếu yêu cầu đã được lưu."
              />
            )}
            <div className={styles.actions}>
              <Button icon={<ArrowLeftOutlined />} size="large" onClick={onBack}>Kết quả sơ bộ</Button>
              <Button type="primary" size="large" icon={<SendOutlined />} htmlType="submit" loading={sending}>
                {sendError ? 'Thử gửi lại' : 'Gửi yêu cầu bán'}
              </Button>
            </div>
          </Section>
        </form>
      ) : (
        <>
          <Alert showIcon type="info" title="Showroom đang tạm ngừng nhận yêu cầu bán" description="Bạn có thể dùng một kênh trực tiếp đang khả dụng." />
          <Button className={styles.backButton} size="large" icon={<ArrowLeftOutlined />} onClick={onBack}>Kết quả sơ bộ</Button>
        </>
      )}
    </div>
  )
}

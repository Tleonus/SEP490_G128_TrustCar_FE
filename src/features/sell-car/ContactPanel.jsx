import { ArrowRightOutlined, PhoneOutlined } from '@ant-design/icons'
import { Alert } from 'antd'
import { Link } from 'react-router-dom'
import { useContactInfo } from '../../config/contactInfo'
import { Section } from './SellCarCommon'
import styles from './SellCar.module.css'

export default function ContactPanel() {
  const contact = useContactInfo()
  const channels = [
    contact.phoneHref && { label: 'Gọi showroom', href: contact.phoneHref, text: contact.phoneDisplay },
    contact.zaloUrl && { label: 'Zalo', href: contact.zaloUrl, text: 'Nhắn tin qua Zalo' },
    contact.messengerUrl && { label: 'Messenger', href: contact.messengerUrl, text: 'Nhắn tin qua Facebook' },
    contact.directionsUrl && { label: 'Đến showroom', href: contact.directionsUrl, text: contact.showroomAddress },
  ].filter(Boolean)
  return (
    <Section title="Liên hệ showroom" icon={<PhoneOutlined />}>
      {channels.length ? <div className={styles.contactLinks}>{channels.map((channel) => (
        <a key={channel.label} href={channel.href} target={channel.href.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer">
          <span><strong>{channel.label}</strong><small>{channel.text}</small></span><ArrowRightOutlined aria-hidden="true" />
        </a>
      ))}</div> : <Alert showIcon type="info" title="Chưa có kênh liên hệ khả dụng" />}
      <p className={styles.contactMore}><Link to="/lien-he">Xem thông tin showroom</Link></p>
    </Section>
  )
}

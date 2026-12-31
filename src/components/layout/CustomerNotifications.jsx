import { useCallback, useEffect, useRef, useState } from 'react'
import { BellOutlined } from '@ant-design/icons'
import { Popover } from 'antd'
import { Link } from 'react-router-dom'
import { notificationService } from '../../services/notificationService'
import { badgeText, notificationLink, notificationText } from './notificationRules'
import header from './Header.module.css'
import styles from './CustomerNotifications.module.css'

const REFRESH_MS = 60000
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })

/** Tải khi mở trang, mỗi 60 giây khi trang đang hiện, và khi khách quay lại. Lỗi thì giữ danh sách cũ. */
function useNotifications() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)
  const run = useCallback((request) => {
    const current = ++latest.current
    return request.then((next) => {
      if (current !== latest.current) return
      setData(next)
      setFailed(false)
    }, () => { if (current === latest.current) setFailed(true) })
  }, [])

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void run(notificationService.list()) }
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      latest.current += 1
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [run])

  return { data, failed, markRead: (until) => run(notificationService.markRead(until)) }
}

function List({ items, fresh, failed, onPick }) {
  if (!items) return <p className={styles.empty}>{failed ? 'Chưa tải được thông báo. Hệ thống sẽ tự thử lại.' : 'Đang tải…'}</p>
  if (!items.length) return <p className={styles.empty}>Chưa có thông báo nào về đơn mua hoặc hồ sơ bán xe.</p>
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={`${item.kind}-${item.requestId}-${item.at}-${item.event}`} data-unread={item.unread || fresh.includes(item.at)}>
          <Link to={notificationLink(item)} onClick={onPick}>
            <strong>{notificationText(item)}</strong>
            <span>{item.code} · <time dateTime={item.at}>{dateTime.format(new Date(item.at))}</time></span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * Chuông thông báo của khách. Chỉ dựng khi khách đã đăng nhập.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F120
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F121
 */
export default function CustomerNotifications() {
  const { data, failed, markRead } = useNotifications()
  const [open, setOpen] = useState(false)
  // Vẫn tô đậm cái vừa đọc trong lần mở này, để khách biết cái nào mới.
  const [fresh, setFresh] = useState([])
  const unread = data?.unreadCount ?? 0

  function toggle(next) {
    setOpen(next)
    if (!next) return setFresh([])
    if (!unread) return undefined
    setFresh(data.items.filter((item) => item.unread).map(({ at }) => at))
    return markRead(data.items[0].at)
  }

  return (
    <Popover open={open} onOpenChange={toggle} trigger="click" placement="bottomRight" title="Thông báo"
      align={{ overflow: { shiftX: 8, adjustY: true } }}
      content={<List items={data?.items} fresh={fresh} failed={failed} onPick={() => toggle(false)} />}>
      <button type="button" className={`${header.wishlistBtn} ${styles.bell}`} aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'} aria-expanded={open}>
        <BellOutlined />
        {unread > 0 && <span className={styles.badge} aria-hidden="true">{badgeText(unread)}</span>}
      </button>
    </Popover>
  )
}

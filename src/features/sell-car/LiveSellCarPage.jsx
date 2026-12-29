import { Alert, ConfigProvider } from 'antd'
import { useSearchParams } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import { useThemeStore } from '../../store/useThemeStore'
import { EditRequest, NewRequest } from './SellFlow'
import SellRequestTracker from './SellRequestTracker'
import styles from './SellCar.module.css'
import live from './LiveSellCar.module.css'

/** Địa chỉ trang giữ đúng chỗ khách đang xem: hồ sơ nào, đang sửa hay đang xem danh sách. */
const PARAM = Object.freeze({ REQUEST: 'ho-so', EDIT: 'sua', VIEW: 'xem' })
const LIST = 'da-gui'

const themeOf = (mode) => ({
  token: mode === 'dark'
    ? { colorPrimary: '#60a5fa', colorBgContainer: '#0d1526', colorBgElevated: '#17233b', colorBorder: '#72839e', borderRadius: 8 }
    : { colorPrimary: '#1d4ed8', colorInfo: '#1d4ed8', colorBorder: '#7b899e', borderRadius: 8 },
  components: { Button: { primaryColor: mode === 'dark' ? '#0b1f3a' : '#fff' } },
})

function Tabs({ tracking, onSelect }) {
  return (
    <nav className={live.tabs} aria-label="Bán xe cho showroom">
      {[['Gửi hồ sơ mới', false], ['Hồ sơ đã gửi', true]].map(([label, value]) => (
        <button key={label} type="button" aria-current={tracking === value ? 'page' : undefined} onClick={() => onSelect(value)}>{label}</button>
      ))}
    </nav>
  )
}

function Content({ owner, phone }) {
  const [params, setParams] = useSearchParams()
  const requestId = params.get(PARAM.REQUEST)
  const editing = Boolean(requestId) && params.get(PARAM.EDIT) === '1'
  const tracking = Boolean(requestId) || params.get(PARAM.VIEW) === LIST

  function show(next) {
    setParams(next)
    window.scrollTo({ top: 0 })
  }
  const openRequest = (id) => show(id ? { [PARAM.REQUEST]: id } : { [PARAM.VIEW]: LIST })

  return (
    <>
      <Tabs tracking={tracking} onSelect={(next) => show(next ? { [PARAM.VIEW]: LIST } : {})} />
      {editing && <EditRequest key={requestId} owner={owner} requestId={requestId} onLeave={() => openRequest(requestId)} />}
      {tracking && !editing && <SellRequestTracker requestId={requestId} onSelect={openRequest} onStart={() => show({})}
        onEdit={() => show({ [PARAM.REQUEST]: requestId, [PARAM.EDIT]: '1' })} />}
      {!tracking && <NewRequest owner={owner} phone={phone} onSent={openRequest} onTrack={() => openRequest(null)} />}
    </>
  )
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F123 */
export default function LiveSellCarPage() {
  const user = useAuthStore((state) => state.user)
  const mode = useThemeStore((state) => state.mode)
  const owner = user?._id || user?.id
  return (
    <ConfigProvider theme={themeOf(mode)}>
      <div className={`${styles.shell} ${live.page}`}>
        <header className={live.head}>
          <h1>Bán xe cho showroom</h1>
          <p>Điền thông tin và chụp ảnh xe theo hướng dẫn. Showroom thẩm định qua ảnh rồi gửi bạn giá tham khảo.</p>
        </header>
        {owner ? <Content key={owner} owner={owner} phone={user?.phone} /> : <Alert showIcon type="error" title="Không xác định được tài khoản đang dùng." />}
      </div>
    </ConfigProvider>
  )
}

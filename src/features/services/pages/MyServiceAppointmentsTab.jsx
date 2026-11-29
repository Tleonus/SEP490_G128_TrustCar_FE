import { useEffect, useState } from 'react'
import { App, Button, Card, Empty, List, Pagination, Popconfirm, Skeleton, Tag, Typography } from 'antd'
import { Link } from 'react-router-dom'
import {
  cancelMyServiceAppointment, fetchMyServiceAppointments,
} from '../api/servicesApi'
import { SERVICE_STATUS } from '../constants/servicesConstants'
import styles from '../styles/MyServiceAppointmentsTab.module.css'

const { Text } = Typography

const formatPrice = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value)
const PAGE_SIZE = 10

/**
 * KAN-96: tab "Dịch vụ" trong /lich-hen — liệt kê lịch dịch vụ của khách, huỷ được khi còn PENDING/CONFIRMED.
 */
export default function MyServiceAppointmentsTab() {
  const { message } = App.useApp()
  const [page, setPage] = useState(1)
  const [response, setResponse] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [cancelling, setCancelling] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const request = { page, reloadKey }
    fetchMyServiceAppointments({ page, limit: PAGE_SIZE }, controller.signal)
      .then(({ items, meta }) => {
        if (!controller.signal.aborted) setResponse({ ...request, items, meta, error: null })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResponse({ ...request, items: [], meta: null, error })
      })
    return () => controller.abort()
  }, [page, reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  const onCancel = async (record) => {
    setCancelling(record.id)
    try {
      await cancelMyServiceAppointment(record.id)
      message.success('Đã huỷ lịch dịch vụ.')
      reload()
    } catch (error) {
      message.error(error?.response?.data?.message || 'Không huỷ được lịch.')
    } finally {
      setCancelling(null)
    }
  }

  if (response?.page !== page || response?.reloadKey !== reloadKey) return <Skeleton active paragraph={{ rows: 6 }} />
  const { error, items, meta } = response
  if (error) {
    return (
      <div className={styles.error}>
        <Text type="danger">{error?.response?.data?.message || 'Không tải được danh sách lịch dịch vụ.'}</Text>
        <Button type="link" onClick={reload}>Thử lại</Button>
      </div>
    )
  }
  if (items.length === 0) {
    return (
      <Empty description="Bạn chưa đặt lịch dịch vụ nào">
        <Link to="/dich-vu"><Button type="primary">Xem các gói dịch vụ</Button></Link>
      </Empty>
    )
  }

  return (
    <>
      <List
        className={styles.list}
        itemLayout="vertical"
        dataSource={items}
        renderItem={(item) => {
          const status = SERVICE_STATUS[item.status] ?? { label: item.status, color: 'default' }
          const canCancel = ['PENDING', 'CONFIRMED'].includes(item.status)
          return (
            <List.Item key={item.id}>
              <Card className={styles.card}>
                <div className={styles.header}>
                  <div>
                    <Text strong>{item.service?.serviceName || 'Dịch vụ'}</Text>
                    <Tag color="blue" className={styles.code}>{item.service?.code}</Tag>
                    <Tag color={status.color}>{status.label}</Tag>
                  </div>
                  <Text type="secondary">{item.appointmentCode}</Text>
                </div>
                <div className={styles.row}>
                  <div>
                    <Text type="secondary">Thời gian</Text>
                    <div><Text strong>{formatSlot(item.scheduledAt)}</Text></div>
                  </div>
                  <div>
                    <Text type="secondary">Biển số xe</Text>
                    <div><Text strong>{item.vehiclePlate || '—'}</Text></div>
                  </div>
                  <div>
                    <Text type="secondary">Giá tham khảo</Text>
                    <div><Text strong className={styles.price}>{formatPrice(item.service?.referencePrice || 0)}</Text></div>
                  </div>
                </div>
                {item.notes && <Text type="secondary" className={styles.notes}>Ghi chú: {item.notes}</Text>}
                {item.cancellation && (
                  <Text type="danger" className={styles.cancelled}>
                    Đã huỷ: {item.cancellation.reason || 'không rõ lý do'}
                  </Text>
                )}
                {canCancel && (
                  <div className={styles.actions}>
                    <Popconfirm
                      title="Huỷ lịch dịch vụ này?"
                      okText="Huỷ lịch"
                      cancelText="Giữ lại"
                      onConfirm={() => onCancel(item)}
                    >
                      <Button danger loading={cancelling === item.id}>Huỷ lịch</Button>
                    </Popconfirm>
                  </div>
                )}
              </Card>
            </List.Item>
          )
        }}
      />
      {meta && meta.total > PAGE_SIZE && (
        <Pagination
          current={meta.page}
          pageSize={PAGE_SIZE}
          total={meta.total}
          onChange={setPage}
          showSizeChanger={false}
          className={styles.pagination}
        />
      )}
    </>
  )
}

/** '2026-12-01T08:00:00+07:00' → 'Thứ ba, 01/12 lúc 08:00'. */
function formatSlot(iso) {
  if (!iso) return ''
  const dayPart = iso.slice(0, 10)
  const timePart = iso.slice(11, 16)
  const [y, m, d] = dayPart.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const weekday = date.toLocaleDateString('vi-VN', { weekday: 'long', timeZone: 'UTC' })
  return `${weekday}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')} lúc ${timePart}`
}

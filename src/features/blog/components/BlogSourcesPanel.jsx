import { useState } from 'react'
import { Button, Popconfirm, Tag, App } from 'antd'
import {
  CopyOutlined,
  DeleteOutlined,
  FilterOutlined,
  GlobalOutlined,
  LinkOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import {
  deleteBlogSource,
  syncSingleBlogSource,
} from '../api/blogApi'
import { BLOG_CATEGORY_LABEL, formatBlogDateTime } from '../constants/blogConstants'
import BlogSourceModal from './BlogSourceModal'
import styles from '../styles/AdminBlogPage.module.css'

export default function BlogSourcesPanel({ sources, logs, onRefresh }) {
  const { notification } = App.useApp()
  const [syncingId, setSyncingId] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingSource, setEditingSource] = useState(null)

  async function handleSyncOne(source) {
    setSyncingId(source._id)
    try {
      const res = await syncSingleBlogSource(source._id)
      const data = res?.data
      if (data?.status === 'FAILED') {
        notification.warning({
          message: `Đồng bộ thất bại: ${source.name}`,
          description: data.message,
        })
      } else {
        notification.success({
          message: `Đã kéo tin từ ${source.name}`,
          description: data?.message || res?.message,
        })
      }
      onRefresh?.()
    } catch (err) {
      notification.error({
        message: 'Lỗi đồng bộ nguồn API',
        description: err?.response?.data?.message || 'Vui lòng thử lại sau.',
      })
    } finally {
      setSyncingId(null)
    }
  }

  async function handleDelete(source) {
    try {
      await deleteBlogSource(source._id)
      notification.success({ message: `Đã xóa nguồn "${source.name}".` })
      onRefresh?.()
    } catch (err) {
      notification.error({
        message: 'Không xóa được nguồn',
        description: err?.response?.data?.message || 'Vui lòng thử lại.',
      })
    }
  }

  return (
    <div className={styles.sourcesWrap}>
      {/* Global Policy Strip */}
      <div className={styles.policyStrip}>
        <div className={styles.policyItem}>
          <span className={`${styles.policyIcon} ${styles.policyBlue}`}>
            <SafetyCertificateOutlined />
          </span>
          <div>
            <strong>Kiểm duyệt trước khi hiển thị</strong>
            <span>Tin API có thể đưa vào hàng Chờ duyệt trước khi lên /tin-tuc</span>
          </div>
        </div>
        <div className={styles.policyItem}>
          <span className={`${styles.policyIcon} ${styles.policyTeal}`}>
            <FilterOutlined />
          </span>
          <div>
            <strong>Bộ lọc từ khóa xe cũ thông minh</strong>
            <span>Lọc tự động theo nhóm từ khóa ô tô, xe lướt, sedan, SUV</span>
          </div>
        </div>
        <div className={styles.policyItem}>
          <span className={`${styles.policyIcon} ${styles.policyOrange}`}>
            <CopyOutlined />
          </span>
          <div>
            <strong>Chống trùng lặp tự động</strong>
            <span>Khớp URL bài gốc — tự động bỏ qua tin đã tồn tại</span>
          </div>
        </div>
      </div>

      {/* Header bar for Sources */}
      <div className={styles.sourcesHead}>
        <div>
          <h3>Danh sách nguồn API &amp; RSS trang xe cũ ({sources.length})</h3>
          <p>Hỗ trợ RSS/XML và REST JSON API từ các chuyên trang ô tô Việt Nam</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditingSource(null)
            setModalOpen(true)
          }}
        >
          Thêm nguồn API / RSS
        </Button>
      </div>

      {/* 2-col Source Cards Grid */}
      <div className={styles.sourceGrid}>
        {sources.map((src) => (
          <div key={src._id} className={styles.sourceCard}>
            <div className={styles.sourceCardTop}>
              <div className={styles.sourceTitleWrap}>
                <span className={`${styles.sourceIcon} ${src.isActive ? styles.sourceIconActive : ''}`}>
                  <GlobalOutlined />
                </span>
                <div>
                  <h4>{src.name}</h4>
                  <span className={styles.sourceMetaLine}>
                    {src.type === 'JSON_API' ? 'REST JSON API' : 'RSS / XML Feed'} · Danh mục:{' '}
                    {BLOG_CATEGORY_LABEL[src.defaultCategory] || src.defaultCategory}
                  </span>
                </div>
              </div>
              <Tag color={src.isActive ? 'green' : 'default'}>
                {src.isActive ? 'Đang hoạt động' : 'Tạm dừng'}
              </Tag>
            </div>

            <div className={styles.endpointBox}>
              <LinkOutlined />
              <span title={src.endpointUrl}>{src.endpointUrl}</span>
            </div>

            <div className={styles.sourceCardFoot}>
              <div className={styles.sourceStats}>
                <span>
                  Đã kéo: <strong>{src.totalFetched || 0} bài</strong> · Chu kỳ: {src.syncIntervalHours || 4}h
                </span>
                <small className={src.lastStatus === 'FAILED' ? styles.syncErr : styles.syncOk}>
                  {src.lastMessage || (src.lastSyncedAt ? `Đồng bộ lúc ${formatBlogDateTime(src.lastSyncedAt)}` : 'Chưa đồng bộ lần nào')}
                </small>
              </div>
              <div className={styles.sourceCardActions}>
                <Button
                  size="small"
                  type="primary"
                  ghost
                  icon={<SyncOutlined spin={syncingId === src._id} />}
                  loading={syncingId === src._id}
                  onClick={() => handleSyncOne(src)}
                >
                  Kéo tin ngay
                </Button>
                <Button
                  size="small"
                  icon={<SettingOutlined />}
                  onClick={() => {
                    setEditingSource(src)
                    setModalOpen(true)
                  }}
                >
                  Cấu hình
                </Button>
                <Popconfirm
                  title="Xóa nguồn API này?"
                  description="Các bài viết đã kéo về vẫn được giữ nguyên."
                  okText="Xóa"
                  cancelText="Hủy"
                  onConfirm={() => handleDelete(src)}
                >
                  <Button size="small" danger icon={<DeleteOutlined />} aria-label="Xóa nguồn" />
                </Popconfirm>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Sync History Table */}
      <div className={styles.tableCard}>
        <div className={styles.logHeader}>
          <h4>Nhật ký đồng bộ API gần đây</h4>
          <span>15 lượt đồng bộ gần nhất</span>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>THỜI GIAN</th>
                <th>NGUỒN API</th>
                <th>BÀI MỚI KÉO</th>
                <th>TRÙNG LẶP BỎ QUA</th>
                <th>KÍCH HOẠT</th>
                <th>KẾT QUẢ</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyCell}>
                    Chưa có lịch sử đồng bộ. Hãy bấm &ldquo;Kéo tin ngay&rdquo; hoặc &ldquo;Đồng bộ API ngay&rdquo; để bắt đầu.
                  </td>
                </tr>
              ) : (
                logs.map((lg) => (
                  <tr key={lg._id}>
                    <td>{formatBlogDateTime(lg.createdAt)}</td>
                    <td><strong>{lg.sourceName}</strong></td>
                    <td className={styles.addedCell}>+{lg.addedCount || 0} bài</td>
                    <td>{lg.skippedCount || 0} bài trùng</td>
                    <td>{lg.trigger === 'AUTO' ? 'Tự động' : 'Admin kích hoạt'}</td>
                    <td>
                      <Tag color={lg.status === 'SUCCESS' ? 'green' : 'red'}>
                        {lg.status === 'SUCCESS' ? 'Thành công' : 'Thất bại'}
                      </Tag>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BlogSourceModal
        key={modalOpen ? (editingSource?._id || 'new-source') : 'closed'}
        open={modalOpen}
        source={editingSource}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          setModalOpen(false)
          onRefresh?.()
        }}
      />
    </div>
  )
}

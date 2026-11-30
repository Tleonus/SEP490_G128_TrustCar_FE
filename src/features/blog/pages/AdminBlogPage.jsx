import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Input, Pagination, Popconfirm, Select, Tag, Tooltip, App } from 'antd'
import {
  CheckOutlined,
  CloudDownloadOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  HourglassOutlined,
  NotificationOutlined,
  PlusOutlined,
  PushpinFilled,
  PushpinOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons'
import { useDebounce } from '../../../hooks/useDebounce'
import { LoadingState, ErrorState, EmptyState } from '../../../components/common/StateBlock'
import {
  deleteBlogPost,
  fetchAdminBlogPost,
  fetchAdminBlogPosts,
  fetchBlogSources,
  fetchBlogStats,
  syncAllBlogSources,
  toggleBlogPostPin,
  updateBlogPostStatus,
} from '../api/blogApi'
import {
  BLOG_CATEGORIES,
  BLOG_ORIGINS,
  BLOG_STATUS_META,
  DEFAULT_BLOG_COVER,
  formatBlogDateTime,
  getOriginBadgeMeta,
} from '../constants/blogConstants'
import BlogPostEditorModal from '../components/BlogPostEditorModal'
import BlogSourcesPanel from '../components/BlogSourcesPanel'
import styles from '../styles/AdminBlogPage.module.css'

const PAGE_SIZE = 10

export default function AdminBlogPage() {
  const { notification } = App.useApp()

  const [activeTab, setActiveTab] = useState('ALL') // ALL | PENDING | SOURCES | DRAFT
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 350)
  const [category, setCategory] = useState('ALL')
  const [origin, setOrigin] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)

  const [stats, setStats] = useState({
    total: 0,
    showroomCount: 0,
    apiCount: 0,
    pendingCount: 0,
    draftCount: 0,
    activeSourcesCount: 0,
    totalSourcesCount: 0,
    lastSyncedAt: null,
  })
  const [posts, setPosts] = useState([])
  const [meta, setMeta] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 })
  const [sourcesData, setSourcesData] = useState({ sources: [], logs: [] })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [syncingAll, setSyncingAll] = useState(false)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editingPost, setEditingPost] = useState(null)

  const effectiveStatus =
    activeTab === 'PENDING'
      ? 'PENDING'
      : activeTab === 'DRAFT'
        ? 'DRAFT'
        : statusFilter

  const loadStatsAndSources = useCallback(async () => {
    try {
      const [st, src] = await Promise.all([fetchBlogStats(), fetchBlogSources()])
      setStats(st)
      setSourcesData(src)
    } catch {
      // handled in main loader
    }
  }, [])

  const loadPosts = useCallback(async () => {
    if (activeTab === 'SOURCES') return
    setLoading(true)
    setError('')
    try {
      const res = await fetchAdminBlogPosts({
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        category: category === 'ALL' ? undefined : category,
        origin: origin === 'ALL' ? undefined : origin,
        status: effectiveStatus === 'ALL' ? undefined : effectiveStatus,
        sort,
      })
      setPosts(res.items)
      setMeta(res.meta)
    } catch (err) {
      const status = err?.response?.status
      setError(
        status === 401
          ? 'Phiên đăng nhập đã hết hạn hoặc thiếu token. Vui lòng đăng nhập lại.'
          : (err?.response?.data?.message || 'Không tải được danh sách bài viết.'),
      )
    } finally {
      setLoading(false)
    }
  }, [activeTab, page, debouncedSearch, category, origin, effectiveStatus, sort])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadStatsAndSources()
    })
    return () => { active = false }
  }, [loadStatsAndSources])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) loadPosts()
    })
    return () => { active = false }
  }, [loadPosts])

  async function refreshAll() {
    await Promise.all([loadStatsAndSources(), loadPosts()])
  }

  async function handleSyncAll() {
    setSyncingAll(true)
    try {
      const res = await syncAllBlogSources()
      const data = res?.data
      notification.success({
        message: 'Đồng bộ API xe cũ hoàn tất',
        description: `Đã quét ${data?.totalSources || 0} nguồn đang hoạt động — kéo mới ${data?.totalAdded || 0} bài (${data?.totalSkipped || 0} bài trùng bỏ qua).`,
      })
      await refreshAll()
    } catch (err) {
      notification.error({
        message: 'Đồng bộ API thất bại',
        description: err?.response?.data?.message || 'Không thể kết nối các nguồn tin bên ngoài.',
      })
    } finally {
      setSyncingAll(false)
    }
  }

  async function handleApprove(post) {
    try {
      await updateBlogPostStatus(post._id, 'PUBLISHED')
      notification.success({ message: `Đã duyệt đăng bài "${post.title}" lên /tin-tuc.` })
      await refreshAll()
    } catch (err) {
      notification.error({
        message: 'Không duyệt được bài viết',
        description: err?.response?.data?.message || 'Vui lòng thử lại.',
      })
    }
  }

  async function handleTogglePin(post) {
    try {
      await toggleBlogPostPin(post._id, { isPinned: !post.isPinned })
      notification.success({
        message: post.isPinned ? 'Đã bỏ ghim bài viết.' : 'Đã ghim bài viết lên mục nổi bật.',
      })
      await loadPosts()
    } catch (err) {
      notification.error({
        message: 'Không cập nhật được trạng thái ghim',
        description: err?.response?.data?.message || 'Vui lòng thử lại.',
      })
    }
  }

  async function handleOpenEdit(post) {
    try {
      const full = await fetchAdminBlogPost(post._id)
      setEditingPost(full || post)
      setEditorOpen(true)
    } catch {
      setEditingPost(post)
      setEditorOpen(true)
    }
  }

  async function handleDelete(post) {
    try {
      await deleteBlogPost(post._id)
      notification.success({ message: 'Đã xóa bài viết.' })
      await refreshAll()
    } catch (err) {
      notification.error({
        message: 'Không xóa được bài viết',
        description: err?.response?.data?.message || 'Vui lòng thử lại.',
      })
    }
  }

  function switchTab(nextTab) {
    setActiveTab(nextTab)
    setPage(1)
  }

  return (
    <div className={styles.page}>
      {/* Top Bar */}
      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>NỘI DUNG &amp; MARKETING · TRUSTCAR</span>
          <h1 className={styles.title}>Quản lý Blog &amp; Đồng bộ Tin Xe Cũ</h1>
          <p className={styles.subtitle}>
            Đăng bài ưu đãi, thông báo chính thức của showroom và quản lý đồng bộ tin tức từ các nguồn API / RSS xe cũ.
          </p>
        </div>
        <div className={styles.headerActions}>
          <Button
            size="large"
            icon={<SyncOutlined spin={syncingAll} />}
            loading={syncingAll}
            onClick={handleSyncAll}
          >
            Đồng bộ API ngay
          </Button>
          <Button
            type="primary"
            size="large"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingPost(null)
              setEditorOpen(true)
            }}
          >
            Tạo bài ưu đãi / thông báo
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Tổng bài viết</span>
            <span className={`${styles.kpiIcon} ${styles.kpiBlue}`}>
              <FileTextOutlined />
            </span>
          </div>
          <strong className={styles.kpiValue}>{stats.total ?? 0}</strong>
          <small className={styles.kpiSubBlue}>Bao gồm bài showroom &amp; tin API</small>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Bài Showroom (Ưu đãi/TB)</span>
            <span className={`${styles.kpiIcon} ${styles.kpiOrange}`}>
              <NotificationOutlined />
            </span>
          </div>
          <strong className={styles.kpiValue}>{stats.showroomCount ?? 0}</strong>
          <small className={styles.kpiSubOrange}>Tin ưu đãi &amp; thông báo cửa hàng</small>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Tin đồng bộ từ API</span>
            <span className={`${styles.kpiIcon} ${styles.kpiTeal}`}>
              <CloudDownloadOutlined />
            </span>
          </div>
          <strong className={styles.kpiValue}>{stats.apiCount ?? 0}</strong>
          <small className={styles.kpiSubTeal}>
            {stats.activeSourcesCount ?? 0}/{stats.totalSourcesCount ?? 0} nguồn API đang hoạt động
          </small>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiTop}>
            <span>Chờ duyệt xuất bản</span>
            <span className={`${styles.kpiIcon} ${styles.kpiRed}`}>
              <HourglassOutlined />
            </span>
          </div>
          <strong className={styles.kpiValue}>{stats.pendingCount ?? 0}</strong>
          <small className={styles.kpiSubRed}>Bài mới kéo về từ API xe cũ</small>
        </div>
      </div>

      {/* Sub-tabs + Live API Health Pill */}
      <div className={styles.tabStrip}>
        <div className={styles.subTabs}>
          {[
            { key: 'ALL', label: `Tất cả bài viết (${stats.total ?? 0})` },
            { key: 'PENDING', label: `Chờ duyệt API (${stats.pendingCount ?? 0})` },
            { key: 'SOURCES', label: `Nguồn cấp API xe cũ (${stats.totalSourcesCount ?? 0})` },
            { key: 'DRAFT', label: `Bản nháp (${stats.draftCount ?? 0})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => switchTab(t.key)}
              className={`${styles.tabBtn} ${activeTab === t.key ? styles.tabBtnActive : ''}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className={styles.apiHealthPill}>
          <span className={styles.liveDot} />
          <span>{stats.activeSourcesCount ?? 0} nguồn API hoạt động</span>
          <span className={styles.healthTime}>
            · {stats.lastSyncedAt ? formatBlogDateTime(stats.lastSyncedAt) : 'Chưa đồng bộ'}
          </span>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'SOURCES' ? (
        <BlogSourcesPanel
          sources={sourcesData.sources}
          logs={sourcesData.logs}
          onRefresh={refreshAll}
        />
      ) : (
        <div className={styles.tableCard}>
          {/* Filter Toolbar */}
          <div className={styles.toolbar}>
            <Input
              prefix={<SearchOutlined />}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Tìm theo tiêu đề bài viết, từ khóa, nguồn API..."
              allowClear
              className={styles.searchInput}
            />
            <div className={styles.filterGroup}>
              <Select
                value={category}
                onChange={(v) => { setCategory(v); setPage(1) }}
                options={BLOG_CATEGORIES}
                style={{ minWidth: 165 }}
              />
              <Select
                value={origin}
                onChange={(v) => { setOrigin(v); setPage(1) }}
                options={BLOG_ORIGINS}
                style={{ minWidth: 130 }}
              />
              {activeTab === 'ALL' && (
                <Select
                  value={statusFilter}
                  onChange={(v) => { setStatusFilter(v); setPage(1) }}
                  options={[
                    { value: 'ALL', label: 'Trạng thái: Tất cả' },
                    { value: 'PUBLISHED', label: 'Đang hiển thị' },
                    { value: 'PENDING', label: 'Chờ duyệt' },
                    { value: 'DRAFT', label: 'Bản nháp' },
                    { value: 'HIDDEN', label: 'Đã ẩn' },
                  ]}
                  style={{ minWidth: 155 }}
                />
              )}
              <Select
                value={sort}
                onChange={(v) => { setSort(v); setPage(1) }}
                options={[
                  { value: 'newest', label: 'Sắp xếp: Mới nhất' },
                  { value: 'views', label: 'Nhiều lượt xem' },
                  { value: 'oldest', label: 'Cũ nhất' },
                ]}
                style={{ minWidth: 150 }}
              />
            </div>
          </div>

          {loading && <LoadingState text="Đang tải danh sách bài viết..." />}
          {!loading && error && <ErrorState message={error} onRetry={refreshAll} />}
          {!loading && !error && posts.length === 0 && (
            <div className={styles.emptyWrap}>
              <EmptyState description="Chưa có bài viết nào trong mục này." />
            </div>
          )}

          {!loading && !error && posts.length > 0 && (
            <>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>BÀI VIẾT</th>
                      <th>LOẠI &amp; NGUỒN</th>
                      <th>TRẠNG THÁI</th>
                      <th>LƯỢT XEM</th>
                      <th>CẬP NHẬT</th>
                      <th>THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {posts.map((post) => {
                      const badge = getOriginBadgeMeta(post)
                      const statusMeta = BLOG_STATUS_META[post.status] || BLOG_STATUS_META.DRAFT
                      const isPending = post.status === 'PENDING'
                      return (
                        <tr key={post._id} className={isPending ? styles.pendingRow : ''}>
                          <td>
                            <div className={styles.postCell}>
                              <img
                                src={post.coverImage || DEFAULT_BLOG_COVER}
                                alt={post.title}
                                className={styles.rowThumb}
                              />
                              <div className={styles.postCellText}>
                                <strong className={styles.postTitle}>{post.title}</strong>
                                <span className={styles.postSub}>
                                  {post.isPinned ? 'Ghim nổi bật · ' : ''}
                                  {post.showInPromoStrip ? 'Promo Strip · ' : ''}
                                  {post.origin === 'API'
                                    ? `Đồng bộ tự động · ${post.sourceName}`
                                    : `Đăng bởi: ${post.authorName || 'TrustCar'}`}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span
                              className={`${styles.originTag} ${
                                badge.tone === 'promo'
                                  ? styles.tagPromo
                                  : badge.tone === 'api'
                                    ? styles.tagApi
                                    : styles.tagNotice
                              }`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td>
                            <Tag color={statusMeta.antColor}>{statusMeta.label}</Tag>
                          </td>
                          <td>
                            <strong>{post.status === 'PUBLISHED' ? (post.views || 0).toLocaleString('vi-VN') : '—'}</strong>
                          </td>
                          <td className={styles.dateCell}>
                            {formatBlogDateTime(post.publishedAt || post.updatedAt || post.createdAt)}
                          </td>
                          <td>
                            <div className={styles.rowActions}>
                              {isPending && (
                                <Button
                                  size="small"
                                  type="primary"
                                  style={{ background: '#1f8a4c', borderColor: '#1f8a4c' }}
                                  icon={<CheckOutlined />}
                                  onClick={() => handleApprove(post)}
                                >
                                  Duyệt
                                </Button>
                              )}
                              {!isPending && (
                                <Tooltip title={post.isPinned ? 'Bỏ ghim nổi bật' : 'Ghim nổi bật'}>
                                  <Button
                                    size="small"
                                    type={post.isPinned ? 'primary' : 'default'}
                                    ghost={post.isPinned}
                                    icon={post.isPinned ? <PushpinFilled /> : <PushpinOutlined />}
                                    onClick={() => handleTogglePin(post)}
                                  />
                                </Tooltip>
                              )}
                              <Tooltip title="Chỉnh sửa">
                                <Button
                                  size="small"
                                  icon={<EditOutlined />}
                                  onClick={() => handleOpenEdit(post)}
                                />
                              </Tooltip>
                              {post.status === 'PUBLISHED' && (
                                <Tooltip title="Xem trang công khai">
                                  <Link to={`/tin-tuc/${post.slug}`} target="_blank" rel="noopener noreferrer">
                                    <Button size="small" icon={<EyeOutlined />} />
                                  </Link>
                                </Tooltip>
                              )}
                              <Popconfirm
                                title="Xóa bài viết này?"
                                description="Thao tác không thể hoàn tác."
                                okText="Xóa"
                                okType="danger"
                                cancelText="Hủy"
                                onConfirm={() => handleDelete(post)}
                              >
                                <Button size="small" danger icon={<DeleteOutlined />} />
                              </Popconfirm>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className={styles.tableFooter}>
                <span>
                  Hiển thị {posts.length} trên tổng số {meta.total} bài viết ({stats.showroomCount ?? 0} TrustCar · {stats.apiCount ?? 0} API)
                </span>
                <Pagination
                  current={page}
                  pageSize={PAGE_SIZE}
                  total={meta.total}
                  showSizeChanger={false}
                  onChange={(nextPage) => setPage(nextPage)}
                />
              </div>
            </>
          )}
        </div>
      )}

      <BlogPostEditorModal
        key={editorOpen ? (editingPost?._id || 'new-post') : 'closed'}
        open={editorOpen}
        post={editingPost}
        onClose={() => setEditorOpen(false)}
        onSaved={() => {
          setEditorOpen(false)
          refreshAll()
        }}
      />
    </div>
  )
}

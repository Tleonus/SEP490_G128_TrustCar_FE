import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Pagination } from 'antd'
import {
  ArrowRightOutlined,
  CalendarOutlined,
  EyeOutlined,
  GlobalOutlined,
  NotificationOutlined,
  PushpinFilled,
  SafetyCertificateFilled,
  SearchOutlined,
  ShopOutlined,
  SyncOutlined,
  ExportOutlined,
} from '@ant-design/icons'
import { useDebounce } from '../../../hooks/useDebounce'
import { LoadingState, ErrorState, EmptyState } from '../../../components/common/StateBlock'
import { fetchPublicBlog } from '../api/blogApi'
import {
  BLOG_CATEGORIES,
  BLOG_ORIGINS,
  DEFAULT_BLOG_COVER,
  formatBlogDate,
  formatBlogDateTime,
  getOriginBadgeMeta,
} from '../constants/blogConstants'
import styles from '../styles/PublicBlogPage.module.css'
import { cdnImage, ImageWidth } from '../../../utils/cdnImage'

const PAGE_SIZE = 9

export default function PublicBlogPage() {
  const [searchParams, setSearchParams] = useSearchParams()

  const search = searchParams.get('q') || ''
  const category = searchParams.get('category') || 'ALL'
  const origin = searchParams.get('origin') || 'ALL'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const debouncedSearch = useDebounce(search, 350)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [payload, setPayload] = useState({
    items: [],
    promoStrip: null,
    featured: [],
    lastSyncedAt: null,
    counts: { totalPublished: 0, byCategory: {} },
  })
  const [meta, setMeta] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 })

  useEffect(() => {
    let active = true
    ;(async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError('')
      try {
        const res = await fetchPublicBlog({
          page,
          limit: PAGE_SIZE,
          category: category === 'ALL' ? undefined : category,
          origin: origin === 'ALL' ? undefined : origin,
          search: debouncedSearch || undefined,
        })
        if (!active) return
        setPayload(res.data)
        setMeta(res.meta)
      } catch (err) {
        if (!active) return
        setError(err?.response?.data?.message || 'Không tải được danh sách tin tức. Vui lòng thử lại.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [page, category, origin, debouncedSearch])

  function updateFilter(changes) {
    const next = new URLSearchParams(searchParams)
    Object.entries(changes).forEach(([k, v]) => {
      if (v && v !== 'ALL') next.set(k, String(v))
      else next.delete(k)
    })
    if (!('page' in changes)) next.delete('page')
    setSearchParams(next, { replace: 'q' in changes })
  }

  const showFeaturedSection =
    !debouncedSearch && category === 'ALL' && origin === 'ALL' && page === 1 && payload.featured?.length > 0

  const mainFeatured = showFeaturedSection ? payload.featured[0] : null
  const sideFeatured = showFeaturedSection ? payload.featured.slice(1, 4) : []

  return (
    <div className={styles.page}>
      {/* ── Hero Banner ── */}
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <span className={styles.eyebrow}>TIN TỨC SHOWROOM &amp; THỊ TRƯỜNG XE CŨ</span>
          <h1 className={styles.heroTitle}>Blog TrustCar — Ưu Đãi &amp; Tin Xe Đã Qua Sử Dụng</h1>
          <p className={styles.heroSubtitle}>
            Cập nhật thông báo ưu đãi chính thức từ Showroom TrustCar cùng tin tức, đánh giá và kinh nghiệm chọn mua xe cũ được tổng hợp tự động từ các chuyên trang uy tín.
          </p>

          <form
            className={styles.heroSearch}
            onSubmit={(e) => {
              e.preventDefault()
              updateFilter({ q: search.trim() })
            }}
          >
            <SearchOutlined className={styles.heroSearchIcon} />
            <input
              type="text"
              value={search}
              onChange={(e) => updateFilter({ q: e.target.value })}
              placeholder="Tìm kiếm ưu đãi showroom, kinh nghiệm mua xe cũ, đánh giá Camry, CX-5..."
              aria-label="Tìm kiếm bài viết tin tức"
              className={styles.heroSearchInput}
            />
            <button type="submit" className={styles.heroSearchBtn}>
              Tìm kiếm
            </button>
          </form>
        </div>
      </section>

      {/* ── Main Content ── */}
      <div className={styles.container}>
        {/* Sticky Showroom Promo Strip */}
        {payload.promoStrip && (
          <div className={styles.promoStrip}>
            <div className={styles.promoLeft}>
              <div className={styles.promoIcon}>
                <NotificationOutlined />
              </div>
              <div className={styles.promoCopy}>
                <div className={styles.promoMetaRow}>
                  <span className={`${styles.badge} ${styles.badgePromo}`}>Ưu đãi Showroom</span>
                  <span className={styles.promoDate}>
                    {payload.promoStrip.promoEndDate
                      ? `Áp dụng đến ${formatBlogDate(payload.promoStrip.promoEndDate)} · Đăng bởi TrustCar Showroom`
                      : 'Thông báo ưu đãi chính thức từ TrustCar Showroom'}
                  </span>
                </div>
                <p className={styles.promoTitle}>{payload.promoStrip.title}</p>
              </div>
            </div>
            <Link to={`/tin-tuc/${payload.promoStrip.slug}`} className={styles.promoCta}>
              Xem ưu đãi <ArrowRightOutlined />
            </Link>
          </div>
        )}

        {/* Category & Origin Filter Bar */}
        <div className={styles.filterBar}>
          <div className={styles.catTabs} role="tablist" aria-label="Danh mục bài viết">
            {BLOG_CATEGORIES.map((cat) => {
              const count =
                cat.value === 'ALL'
                  ? payload.counts?.totalPublished
                  : payload.counts?.byCategory?.[cat.value]
              const active = category === cat.value
              return (
                <button
                  key={cat.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateFilter({ category: cat.value })}
                  className={`${styles.catBtn} ${active ? styles.catBtnActive : ''}`}
                >
                  {cat.label}
                  {typeof count === 'number' && count > 0 ? ` (${count})` : ''}
                </button>
              )
            })}
          </div>

          <div className={styles.originSwitch} role="group" aria-label="Lọc theo nguồn bài viết">
            {BLOG_ORIGINS.map((src) => {
              const active = origin === src.value
              return (
                <button
                  key={src.value}
                  type="button"
                  onClick={() => updateFilter({ origin: src.value })}
                  className={`${styles.originBtn} ${active ? styles.originBtnActive : ''}`}
                >
                  {src.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Loading / Error */}
        {loading && <LoadingState text="Đang tải tin tức & bài viết..." />}
        {!loading && error && <ErrorState message={error} />}

        {/* Featured 2-column Section */}
        {!loading && !error && showFeaturedSection && mainFeatured && (
          <section className={styles.featuredSection} aria-label="Bài viết nổi bật">
            <article className={styles.featuredMain}>
              <Link to={`/tin-tuc/${mainFeatured.slug}`} className={styles.featuredCoverLink}>
                <img
                  src={cdnImage(mainFeatured.coverImage, ImageWidth.LARGE) || DEFAULT_BLOG_COVER}
                  alt={mainFeatured.title}
                  className={styles.featuredCover}
                />
                {mainFeatured.isPinned && (
                  <span className={styles.pinPill}>
                    <PushpinFilled /> Bài ghim nổi bật · {mainFeatured.sourceName || 'TrustCar Showroom'}
                  </span>
                )}
              </Link>
              <div className={styles.featuredBody}>
                <div className={styles.metaRow}>
                  <OriginBadge post={mainFeatured} />
                  <span className={styles.metaText}>
                    <CalendarOutlined /> {formatBlogDate(mainFeatured.publishedAt || mainFeatured.createdAt)}
                  </span>
                  <span className={styles.metaText}>
                    <EyeOutlined /> {(mainFeatured.views || 0).toLocaleString('vi-VN')} lượt xem
                  </span>
                </div>
                <Link to={`/tin-tuc/${mainFeatured.slug}`} className={styles.featuredTitle}>
                  {mainFeatured.title}
                </Link>
                <p className={styles.featuredExcerpt}>{mainFeatured.excerpt}</p>
                <div className={styles.featuredFooter}>
                  <div className={styles.authorChip}>
                    <span className={styles.authorBadge}>
                      <SafetyCertificateFilled />
                    </span>
                    <span>{mainFeatured.authorName || 'Ban Truyền Thông TrustCar'}</span>
                  </div>
                  <Link to={`/tin-tuc/${mainFeatured.slug}`} className={styles.readMoreLink}>
                    Đọc chi tiết <ArrowRightOutlined />
                  </Link>
                </div>
              </div>
            </article>

            {sideFeatured.length > 0 && (
              <div className={styles.featuredSide}>
                {sideFeatured.map((post) => (
                  <article key={post._id} className={styles.sideCard}>
                    <Link to={`/tin-tuc/${post.slug}`} className={styles.sideThumbWrap}>
                      <img
                        src={cdnImage(post.coverImage, ImageWidth.CARD) || DEFAULT_BLOG_COVER}
                        alt={post.title}
                        className={styles.sideThumb}
                      />
                    </Link>
                    <div className={styles.sideCopy}>
                      <OriginBadge post={post} />
                      <Link to={`/tin-tuc/${post.slug}`} className={styles.sideTitle}>
                        {post.title}
                      </Link>
                      <span className={styles.sideMeta}>
                        {post.origin === 'API' ? <GlobalOutlined /> : <ShopOutlined />}
                        {formatBlogDate(post.publishedAt || post.createdAt)} · {post.sourceName || 'TrustCar'}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Latest Grid Section */}
        {!loading && !error && (
          <section className={styles.gridSection}>
            <div className={styles.gridHeader}>
              <div>
                <h2 className={styles.gridHeading}>
                  {debouncedSearch
                    ? `Kết quả tìm kiếm cho "${debouncedSearch}"`
                    : 'Bài viết mới nhất & Tin tổng hợp thị trường'}
                </h2>
                <p className={styles.gridSub}>
                  Kết hợp tin ưu đãi chính thức từ TrustCar và bài viết chọn lọc qua API từ các chuyên trang xe cũ
                </p>
              </div>
              <div className={styles.syncChip}>
                <SyncOutlined />
                <span>
                  {payload.lastSyncedAt
                    ? `API đồng bộ gần nhất: ${formatBlogDateTime(payload.lastSyncedAt)}`
                    : 'Hỗ trợ đồng bộ tin tự động từ API'}
                </span>
              </div>
            </div>

            {payload.items.length === 0 ? (
              <EmptyState description="Chưa có bài viết nào phù hợp với bộ lọc hiện tại." />
            ) : (
              <>
                <div className={styles.postGrid}>
                  {payload.items.map((post) => {
                    const isApi = post.origin === 'API'
                    return (
                      <article key={post._id} className={styles.card}>
                        <Link to={`/tin-tuc/${post.slug}`} className={styles.cardCoverWrap}>
                          <img
                            src={cdnImage(post.coverImage, ImageWidth.CARD) || DEFAULT_BLOG_COVER}
                            alt={post.title}
                            className={styles.cardCover}
                            loading="lazy"
                          />
                        </Link>
                        <div className={styles.cardBody}>
                          <OriginBadge post={post} />
                          <Link to={`/tin-tuc/${post.slug}`} className={styles.cardTitle}>
                            {post.title}
                          </Link>
                          <p className={styles.cardExcerpt}>{post.excerpt}</p>
                          <div className={styles.cardFooter}>
                            <span className={styles.cardMeta}>
                              {formatBlogDate(post.publishedAt || post.createdAt)} · {post.sourceName || 'TrustCar'}
                            </span>
                            {isApi && post.sourceUrl ? (
                              <a
                                href={post.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.cardLinkApi}
                              >
                                Đọc bài gốc <ExportOutlined />
                              </a>
                            ) : (
                              <Link to={`/tin-tuc/${post.slug}`} className={styles.cardLink}>
                                Xem chi tiết <ArrowRightOutlined />
                              </Link>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {meta.total > PAGE_SIZE && (
                  <div className={styles.pagination}>
                    <Pagination
                      current={page}
                      pageSize={PAGE_SIZE}
                      total={meta.total}
                      showSizeChanger={false}
                      onChange={(nextPage) => updateFilter({ page: nextPage })}
                    />
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

function OriginBadge({ post }) {
  const { label, tone } = getOriginBadgeMeta(post)
  const toneClass =
    tone === 'promo'
      ? styles.badgePromo
      : tone === 'api'
        ? styles.badgeApi
        : styles.badgeNotice
  return <span className={`${styles.badge} ${toneClass}`}>{label}</span>
}

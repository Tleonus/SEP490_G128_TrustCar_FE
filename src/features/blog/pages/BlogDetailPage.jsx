import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  ExportOutlined,
  EyeOutlined,
  GlobalOutlined,
  SafetyCertificateFilled,
  TagOutlined,
} from '@ant-design/icons'
import { LoadingState, ErrorState } from '../../../components/common/StateBlock'
import { formatPrice, formatMileage } from '../../../utils/format'
import { getCarTitle, getCoverImage } from '../../../utils/car'
import { fetchPublicBlogDetail } from '../api/blogApi'
import {
  DEFAULT_BLOG_COVER,
  formatBlogDate,
  getOriginBadgeMeta,
} from '../constants/blogConstants'
import styles from '../styles/BlogDetailPage.module.css'
import { cdnImage, ImageWidth } from '../../../utils/cdnImage'

export default function BlogDetailPage() {
  const { slug } = useParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [post, setPost] = useState(null)
  const [related, setRelated] = useState([])

  useEffect(() => {
    let active = true
    ;(async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError('')
      try {
        const res = await fetchPublicBlogDetail(slug)
        if (!active) return
        setPost(res.post)
        setRelated(res.related || [])
      } catch (err) {
        if (!active) return
        setError(err?.response?.data?.message || 'Không tìm thấy bài viết bạn yêu cầu.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => { active = false }
  }, [slug])

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <LoadingState text="Đang tải nội dung bài viết..." />
        </div>
      </div>
    )
  }

  if (error || !post) {
    return (
      <div className={styles.page}>
        <div className={styles.container}>
          <Link to="/tin-tuc" className={styles.backLink}>
            <ArrowLeftOutlined /> Quay lại Tin tức &amp; Blog
          </Link>
          <ErrorState message={error || 'Không tìm thấy bài viết.'} />
        </div>
      </div>
    )
  }

  const badge = getOriginBadgeMeta(post)
  const isApi = post.origin === 'API'
  const paragraphs = String(post.content || post.excerpt || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link to="/tin-tuc" className={styles.backLink}>
          <ArrowLeftOutlined /> Quay lại Tin tức &amp; Blog TrustCar
        </Link>

        <article className={styles.article}>
          <header className={styles.articleHeader}>
            <div className={styles.metaRow}>
              <span
                className={`${styles.badge} ${
                  badge.tone === 'promo'
                    ? styles.badgePromo
                    : badge.tone === 'api'
                      ? styles.badgeApi
                      : styles.badgeNotice
                }`}
              >
                {badge.label}
              </span>
              <span className={styles.metaItem}>
                <CalendarOutlined /> {formatBlogDate(post.publishedAt || post.createdAt)}
              </span>
              <span className={styles.metaItem}>
                <ClockCircleOutlined /> {post.readingMinutes || 3} phút đọc
              </span>
              <span className={styles.metaItem}>
                <EyeOutlined /> {(post.views || 0).toLocaleString('vi-VN')} lượt xem
              </span>
            </div>

            <h1 className={styles.title}>{post.title}</h1>
            {post.excerpt && <p className={styles.excerpt}>{post.excerpt}</p>}

            <div className={styles.authorBar}>
              <div className={styles.authorInfo}>
                <span className={styles.authorIcon}>
                  {isApi ? <GlobalOutlined /> : <SafetyCertificateFilled />}
                </span>
                <div>
                  <strong>{post.authorName || post.sourceName || 'TrustCar Showroom'}</strong>
                  <span>
                    {isApi
                      ? `Tin tổng hợp tự động từ nguồn ${post.sourceName}`
                      : 'Bài viết chính thức từ TrustCar Showroom'}
                  </span>
                </div>
              </div>

              {(post.promoStartDate || post.promoEndDate) && (
                <div className={styles.promoPeriod}>
                  Hiệu lực ưu đãi: {formatBlogDate(post.promoStartDate)} – {formatBlogDate(post.promoEndDate)}
                </div>
              )}
            </div>
          </header>

          {post.coverImage && (
            <div className={styles.coverWrap}>
              <img
                src={cdnImage(post.coverImage, ImageWidth.LARGE) || DEFAULT_BLOG_COVER}
                alt={post.title}
                className={styles.cover}
              />
            </div>
          )}

          <div className={styles.body}>
            {paragraphs.map((line, idx) => (
              <p key={idx} className={styles.paragraph}>
                {line}
              </p>
            ))}

            {isApi && post.sourceUrl && (
              <div className={styles.externalBox}>
                <div>
                  <strong>Nguồn bài viết gốc: {post.sourceName}</strong>
                  <p>
                    Bài viết được hệ thống TrustCar tổng hợp tự động để giúp bạn nắm bắt thị trường xe đã qua sử dụng. Bấm nút bên phải để đọc toàn văn tại trang gốc.
                  </p>
                </div>
                <a
                  href={post.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.externalBtn}
                >
                  Đọc bài đầy đủ <ExportOutlined />
                </a>
              </div>
            )}

            {Array.isArray(post.tags) && post.tags.length > 0 && (
              <div className={styles.tagsRow}>
                <TagOutlined />
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    to={`/tin-tuc?q=${encodeURIComponent(tag)}`}
                    className={styles.tagChip}
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </article>

        {/* Linked CPO Cars in Showroom */}
        {Array.isArray(post.linkedCarIds) && post.linkedCarIds.length > 0 && (
          <section className={styles.linkedSection}>
            <div className={styles.sectionHeadRow}>
              <div>
                <h2>Xe CPO áp dụng &amp; gợi ý tại TrustCar Showroom</h2>
                <p>Xem chi tiết kiểm định 176 hạng mục và đặt lịch lái thử trực tuyến</p>
              </div>
              <Link to="/xe" className={styles.viewAllCars}>
                Xem toàn bộ kho xe <ArrowRightOutlined />
              </Link>
            </div>
            <div className={styles.linkedGrid}>
              {post.linkedCarIds.map((car) => {
                const cover = getCoverImage(car)
                const img = typeof cover === 'string' ? cover : cover?.url
                return (
                  <Link
                    key={car._id}
                    to={`/xe/${car.vehicleCode || car._id}`}
                    className={styles.carMiniCard}
                  >
                    <img
                      src={cdnImage(img, ImageWidth.CARD) || DEFAULT_BLOG_COVER}
                      alt={getCarTitle(car)}
                      className={styles.carMiniImg}
                    />
                    <div className={styles.carMiniInfo}>
                      <strong>{getCarTitle(car)}</strong>
                      <span className={styles.carMiniPrice}>{formatPrice(car.price)}</span>
                      <span className={styles.carMiniMeta}>
                        {car.year || '—'} · {formatMileage(car.mileage)}
                      </span>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {/* Related Posts */}
        {related.length > 0 && (
          <section className={styles.relatedSection}>
            <h2 className={styles.relatedHeading}>Bài viết liên quan</h2>
            <div className={styles.relatedGrid}>
              {related.map((item) => (
                <Link key={item._id} to={`/tin-tuc/${item.slug}`} className={styles.relatedCard}>
                  <img
                    src={cdnImage(item.coverImage, ImageWidth.CARD) || DEFAULT_BLOG_COVER}
                    alt={item.title}
                    className={styles.relatedImg}
                  />
                  <div className={styles.relatedBody}>
                    <span className={styles.relatedMeta}>
                      {formatBlogDate(item.publishedAt || item.createdAt)} · {item.sourceName}
                    </span>
                    <h3>{item.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

export const BLOG_CATEGORIES = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PROMOTION', label: 'Ưu đãi & Khuyến mãi' },
  { value: 'ANNOUNCEMENT', label: 'Thông báo cửa hàng' },
  { value: 'USED_CAR_MARKET', label: 'Thị trường xe cũ' },
  { value: 'BUYING_GUIDE', label: 'Kinh nghiệm chọn xe' },
  { value: 'CAR_REVIEW', label: 'Đánh giá xe' },
]

export const BLOG_CATEGORY_LABEL = {
  PROMOTION: 'Ưu đãi Showroom',
  ANNOUNCEMENT: 'Thông báo TrustCar',
  USED_CAR_MARKET: 'Thị trường xe cũ',
  BUYING_GUIDE: 'Kinh nghiệm chọn xe',
  CAR_REVIEW: 'Đánh giá xe',
}

export const BLOG_ORIGINS = [
  { value: 'ALL', label: 'Mọi nguồn' },
  { value: 'SHOWROOM', label: 'TrustCar' },
  { value: 'API', label: 'Tin API' },
]

export const BLOG_STATUS_META = {
  PUBLISHED: { label: 'Đang hiển thị', tone: 'published', antColor: 'green' },
  PENDING: { label: 'Chờ duyệt', tone: 'pending', antColor: 'orange' },
  DRAFT: { label: 'Bản nháp', tone: 'draft', antColor: 'default' },
  HIDDEN: { label: 'Đã ẩn', tone: 'hidden', antColor: 'red' },
}

export const SHOWROOM_POST_TYPES = [
  {
    value: 'PROMOTION',
    label: 'Ưu đãi & Khuyến mãi',
    desc: 'Giảm giá, hỗ trợ trước bạ, gói quà tặng',
    tone: 'promo',
  },
  {
    value: 'ANNOUNCEMENT',
    label: 'Thông báo cửa hàng',
    desc: 'Lịch hoạt động, nâng cấp dịch vụ showroom',
    tone: 'notice',
  },
  {
    value: 'BUYING_GUIDE',
    label: 'Cẩm nang TrustCar',
    desc: 'Kiến thức kiểm định CPO, kinh nghiệm chọn xe',
    tone: 'guide',
  },
]

export const API_SOURCE_CATEGORIES = [
  { value: 'USED_CAR_MARKET', label: 'Thị trường xe cũ' },
  { value: 'BUYING_GUIDE', label: 'Kinh nghiệm chọn xe' },
  { value: 'CAR_REVIEW', label: 'Đánh giá xe' },
]

export const DEFAULT_BLOG_COVER =
  'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=900&h=520&fit=crop'

export function getOriginBadgeMeta(post) {
  if (!post) return { label: 'TrustCar', tone: 'notice' }
  if (post.origin === 'API') {
    const src = post.sourceName ? `API · ${post.sourceName}` : 'Tin API Xe Cũ'
    return { label: src, tone: 'api' }
  }
  if (post.category === 'PROMOTION') {
    return { label: 'Ưu đãi Showroom', tone: 'promo' }
  }
  if (post.category === 'ANNOUNCEMENT') {
    return { label: 'Thông báo TrustCar', tone: 'notice' }
  }
  return { label: BLOG_CATEGORY_LABEL[post.category] || 'TrustCar Showroom', tone: 'notice' }
}

export function formatBlogDate(value) {
  if (!value) return '—'
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt)
}

export function formatBlogDateTime(value) {
  if (!value) return 'Chưa đồng bộ'
  const dt = new Date(value)
  if (Number.isNaN(dt.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt)
}

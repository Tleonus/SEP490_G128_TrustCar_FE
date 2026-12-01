import { useEffect, useState } from 'react'
import { Button, Input, Modal, Select, Switch, App } from 'antd'
import {
  BookOutlined,
  CarOutlined,
  NotificationOutlined,
  SoundOutlined,
} from '@ant-design/icons'
import {
  createBlogPost,
  fetchSelectableCars,
  updateBlogPost,
} from '../api/blogApi'
import { DEFAULT_BLOG_COVER, SHOWROOM_POST_TYPES } from '../constants/blogConstants'
import styles from '../styles/AdminBlogPage.module.css'

const { TextArea } = Input

function toDateInputValue(val) {
  if (!val) return ''
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

function buildInitialForm(post) {
  if (!post) {
    return {
      category: 'PROMOTION',
      title: '',
      excerpt: '',
      coverImage: '',
      content: '',
      status: 'PUBLISHED',
      isPinned: false,
      showInPromoStrip: false,
      promoStartDate: '',
      promoEndDate: '',
      tagsText: '',
      linkedCarIds: [],
    }
  }
  return {
    category: post.category || 'PROMOTION',
    title: post.title || '',
    excerpt: post.excerpt || '',
    coverImage: post.coverImage || '',
    content: post.content || '',
    status: post.status || 'PUBLISHED',
    isPinned: Boolean(post.isPinned),
    showInPromoStrip: Boolean(post.showInPromoStrip),
    promoStartDate: toDateInputValue(post.promoStartDate),
    promoEndDate: toDateInputValue(post.promoEndDate),
    tagsText: Array.isArray(post.tags) ? post.tags.join(', ') : '',
    linkedCarIds: Array.isArray(post.linkedCarIds)
      ? post.linkedCarIds.map((c) => (typeof c === 'object' ? c._id : c))
      : [],
  }
}

export default function BlogPostEditorModal({ open, post, onClose, onSaved }) {
  const { notification } = App.useApp()
  const isEdit = Boolean(post?._id)

  const [saving, setSaving] = useState(false)
  const [cars, setCars] = useState([])
  const [form, setForm] = useState(() => buildInitialForm(post))

  useEffect(() => {
    if (!open) return
    let active = true
    fetchSelectableCars()
      .then((list) => { if (active) setCars(list) })
      .catch(() => { if (active) setCars([]) })
    return () => { active = false }
  }, [open])

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(statusOverride) {
    if (!form.title.trim() || form.title.trim().length < 5) {
      notification.warning({ message: 'Vui lòng nhập tiêu đề bài viết (ít nhất 5 ký tự).' })
      return
    }
    if (!form.content.trim() || form.content.trim().length < 10) {
      notification.warning({ message: 'Vui lòng nhập nội dung chi tiết (ít nhất 10 ký tự).' })
      return
    }

    setSaving(true)
    try {
      const payload = {
        category: form.category,
        title: form.title.trim(),
        excerpt: form.excerpt.trim(),
        coverImage: form.coverImage.trim() || null,
        content: form.content.trim(),
        status: statusOverride || form.status,
        isPinned: form.isPinned,
        showInPromoStrip: form.showInPromoStrip,
        promoStartDate: form.promoStartDate || null,
        promoEndDate: form.promoEndDate || null,
        tags: form.tagsText,
        linkedCarIds: form.linkedCarIds,
      }

      if (isEdit) {
        await updateBlogPost(post._id, payload)
        notification.success({ message: 'Đã cập nhật bài viết thành công.' })
      } else {
        await createBlogPost(payload)
        notification.success({
          message:
            payload.status === 'DRAFT'
              ? 'Đã lưu bản nháp bài viết.'
              : 'Đã xuất bản bài viết lên trang Tin tức.',
        })
      }
      onSaved?.()
    } catch (err) {
      notification.error({
        message: 'Không lưu được bài viết',
        description: err?.response?.data?.message || 'Vui lòng kiểm tra lại dữ liệu nhập.',
      })
    } finally {
      setSaving(false)
    }
  }

  const carOptions = cars.map((car) => ({
    value: car._id,
    label: `${car.brand || ''} ${car.model || ''} ${car.year || ''} (${car.vehicleCode || ''})`.trim(),
  }))

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={980}
      title={isEdit ? 'Chỉnh sửa bài viết' : 'Soạn bài viết Showroom (Ưu đãi / Thông báo)'}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose} disabled={saving}>
          Hủy
        </Button>,
        <Button key="draft" onClick={() => handleSubmit('DRAFT')} loading={saving}>
          Lưu bản nháp
        </Button>,
        <Button
          key="publish"
          type="primary"
          onClick={() => handleSubmit('PUBLISHED')}
          loading={saving}
        >
          {isEdit ? 'Lưu & Hiển thị' : 'Xuất bản bài viết'}
        </Button>,
      ]}
    >
      <div className={styles.editorGrid}>
        {/* Left Main Content */}
        <div className={styles.editorMain}>
          {(!isEdit || post?.origin === 'SHOWROOM') && (
            <div className={styles.fieldBlock}>
              <label className={styles.fieldLabel}>Loại bài viết của cửa hàng *</label>
              <div className={styles.typeCards}>
                {SHOWROOM_POST_TYPES.map((t) => {
                  const active = form.category === t.value
                  const IconComp =
                    t.tone === 'promo'
                      ? SoundOutlined
                      : t.tone === 'notice'
                        ? NotificationOutlined
                        : BookOutlined
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setField('category', t.value)}
                      className={`${styles.typeCard} ${active ? styles.typeCardActive : ''}`}
                    >
                      <span className={styles.typeCardTitle}>
                        <IconComp /> {t.label}
                      </span>
                      <span className={styles.typeCardDesc}>{t.desc}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Tiêu đề bài viết *</label>
            <Input
              size="large"
              value={form.title}
              onChange={(e) => setField('title', e.target.value)}
              placeholder="VD: Lễ hội Xe Lướt CPO Tháng 12: Giảm trực tiếp 35 triệu..."
              maxLength={240}
            />
          </div>

          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Tóm tắt ngắn (hiển thị trên thẻ bài)</label>
            <TextArea
              rows={2}
              value={form.excerpt}
              onChange={(e) => setField('excerpt', e.target.value)}
              placeholder="Mô tả ngắn gọn điểm nổi bật của ưu đãi hoặc thông báo..."
              maxLength={600}
            />
          </div>

          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>URL Ảnh bìa (tỉ lệ 16:9)</label>
            <div className={styles.coverInputRow}>
              <img
                src={form.coverImage || DEFAULT_BLOG_COVER}
                alt="Preview ảnh bìa"
                className={styles.coverPreview}
              />
              <Input
                value={form.coverImage}
                onChange={(e) => setField('coverImage', e.target.value)}
                placeholder="https://images.unsplash.com/..."
              />
            </div>
          </div>

          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Nội dung chi tiết *</label>
            <TextArea
              rows={9}
              value={form.content}
              onChange={(e) => setField('content', e.target.value)}
              placeholder="Nhập chi tiết chương trình ưu đãi, điều kiện áp dụng, lịch làm việc showroom hoặc nội dung bài viết..."
            />
          </div>
        </div>

        {/* Right Publishing Settings */}
        <div className={styles.editorSide}>
          <div className={styles.sidePanel}>
            <h4 className={styles.sidePanelTitle}>Cấu hình hiển thị</h4>

            <div className={styles.switchRow}>
              <div>
                <strong>Ghim nổi bật đầu trang</strong>
                <span>Hiển thị tại khung Featured chính của /tin-tuc</span>
              </div>
              <Switch checked={form.isPinned} onChange={(v) => setField('isPinned', v)} />
            </div>

            <div className={styles.switchRow}>
              <div>
                <strong>Bật dải Promo Strip</strong>
                <span>Hiện thanh thông báo ưu đãi ngay dưới Hero</span>
              </div>
              <Switch
                checked={form.showInPromoStrip}
                onChange={(v) => setField('showInPromoStrip', v)}
              />
            </div>

            {form.category === 'PROMOTION' && (
              <div className={styles.promoDateBox}>
                <span className={styles.promoDateTitle}>Thời gian hiệu lực ưu đãi</span>
                <div className={styles.dateRow}>
                  <input
                    type="date"
                    value={form.promoStartDate}
                    onChange={(e) => setField('promoStartDate', e.target.value)}
                    className={styles.dateInput}
                    aria-label="Ngày bắt đầu ưu đãi"
                  />
                  <input
                    type="date"
                    value={form.promoEndDate}
                    onChange={(e) => setField('promoEndDate', e.target.value)}
                    className={styles.dateInput}
                    aria-label="Ngày kết thúc ưu đãi"
                  />
                </div>
              </div>
            )}

            <div className={styles.fieldBlock}>
              <label className={styles.fieldLabel}>Thẻ từ khóa (phân cách bởi dấu phẩy)</label>
              <Input
                value={form.tagsText}
                onChange={(e) => setField('tagsText', e.target.value)}
                placeholder="Ưu đãi CPO, Trước bạ 100%, Xe lướt"
              />
            </div>
          </div>

          <div className={styles.sidePanel}>
            <h4 className={styles.sidePanelTitle}>
              <CarOutlined /> Gắn xe CPO áp dụng
            </h4>
            <p className={styles.sidePanelHint}>
              Các xe được chọn sẽ hiển thị ngay cuối bài viết để khách xem và đặt cọc trực tiếp.
            </p>
            <Select
              mode="multiple"
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Chọn xe trong kho TrustCar..."
              value={form.linkedCarIds}
              onChange={(vals) => setField('linkedCarIds', vals)}
              options={carOptions}
              style={{ width: '100%' }}
              maxTagCount={3}
            />
          </div>
        </div>
      </div>
    </Modal>
  )
}

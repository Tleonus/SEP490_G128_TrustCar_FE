import { useState } from 'react'
import { Button, Input, InputNumber, Modal, Select, Switch, App } from 'antd'
import { createBlogSource, updateBlogSource } from '../api/blogApi'
import { API_SOURCE_CATEGORIES } from '../constants/blogConstants'
import styles from '../styles/AdminBlogPage.module.css'

function buildInitialSource(source) {
  if (!source) {
    return {
      name: '',
      type: 'RSS',
      endpointUrl: '',
      defaultCategory: 'USED_CAR_MARKET',
      keywordsText: 'ô tô, xe cũ, xe lướt, sedan, suv',
      requireApproval: true,
      isActive: true,
      syncIntervalHours: 4,
      maxItemsPerSync: 10,
    }
  }
  return {
    name: source.name || '',
    type: source.type || 'RSS',
    endpointUrl: source.endpointUrl || '',
    defaultCategory: source.defaultCategory || 'USED_CAR_MARKET',
    keywordsText: Array.isArray(source.keywords) ? source.keywords.join(', ') : '',
    requireApproval: source.requireApproval !== false,
    isActive: source.isActive !== false,
    syncIntervalHours: source.syncIntervalHours || 4,
    maxItemsPerSync: source.maxItemsPerSync || 10,
  }
}

export default function BlogSourceModal({ open, source, onClose, onSaved }) {
  const { notification } = App.useApp()
  const isEdit = Boolean(source?._id)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(() => buildInitialSource(source))

  function setField(k, v) {
    setForm((prev) => ({ ...prev, [k]: v }))
  }

  async function handleSave() {
    if (!form.name.trim() || !form.endpointUrl.trim()) {
      notification.warning({ message: 'Vui lòng nhập tên nguồn và đường dẫn API / RSS.' })
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        endpointUrl: form.endpointUrl.trim(),
        defaultCategory: form.defaultCategory,
        keywords: form.keywordsText,
        requireApproval: form.requireApproval,
        isActive: form.isActive,
        syncIntervalHours: form.syncIntervalHours,
        maxItemsPerSync: form.maxItemsPerSync,
      }
      if (isEdit) {
        await updateBlogSource(source._id, payload)
        notification.success({ message: 'Đã cập nhật cấu hình nguồn API.' })
      } else {
        await createBlogSource(payload)
        notification.success({ message: 'Đã thêm nguồn API / RSS mới.' })
      }
      onSaved?.()
    } catch (err) {
      notification.error({
        message: 'Không lưu được nguồn API',
        description: err?.response?.data?.message || 'Vui lòng kiểm tra lại URL nguồn.',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={620}
      title={isEdit ? 'Cấu hình nguồn API / RSS xe cũ' : 'Thêm nguồn API / RSS trang xe cũ'}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose} disabled={saving}>
          Hủy
        </Button>,
        <Button key="save" type="primary" onClick={handleSave} loading={saving}>
          {isEdit ? 'Lưu cấu hình' : 'Thêm nguồn'}
        </Button>,
      ]}
    >
      <div className={styles.sourceForm}>
        <div className={styles.fieldBlock}>
          <label className={styles.fieldLabel}>Tên nguồn tin *</label>
          <Input
            value={form.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder="VD: VnExpress Xe — Chuyên mục Ô tô"
          />
        </div>

        <div className={styles.twoCol}>
          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Định dạng API</label>
            <Select
              value={form.type}
              onChange={(v) => setField('type', v)}
              options={[
                { value: 'RSS', label: 'RSS / XML Feed' },
                { value: 'JSON_API', label: 'REST JSON API' },
              ]}
              style={{ width: '100%' }}
            />
          </div>

          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Danh mục đích trên /tin-tuc</label>
            <Select
              value={form.defaultCategory}
              onChange={(v) => setField('defaultCategory', v)}
              options={API_SOURCE_CATEGORIES}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div className={styles.fieldBlock}>
          <label className={styles.fieldLabel}>Endpoint URL (RSS hoặc JSON API) *</label>
          <Input
            value={form.endpointUrl}
            onChange={(e) => setField('endpointUrl', e.target.value)}
            placeholder="https://vnexpress.net/rss/oto-xe-may.rss"
          />
        </div>

        <div className={styles.fieldBlock}>
          <label className={styles.fieldLabel}>Bộ lọc từ khóa xe cũ (phân cách bằng dấu phẩy)</label>
          <Input
            value={form.keywordsText}
            onChange={(e) => setField('keywordsText', e.target.value)}
            placeholder="ô tô, xe cũ, xe lướt, sedan, suv, kiểm định"
          />
        </div>

        <div className={styles.twoCol}>
          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Chu kỳ đồng bộ (giờ)</label>
            <InputNumber
              min={1}
              max={168}
              value={form.syncIntervalHours}
              onChange={(v) => setField('syncIntervalHours', v || 4)}
              style={{ width: '100%' }}
            />
          </div>
          <div className={styles.fieldBlock}>
            <label className={styles.fieldLabel}>Số bài tối đa / lần kéo</label>
            <InputNumber
              min={1}
              max={30}
              value={form.maxItemsPerSync}
              onChange={(v) => setField('maxItemsPerSync', v || 10)}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div className={styles.switchRow}>
          <div>
            <strong>Kiểm duyệt trước khi hiển thị</strong>
            <span>Bài kéo về sẽ vào hàng Chờ duyệt trước khi lên trang khách</span>
          </div>
          <Switch
            checked={form.requireApproval}
            onChange={(v) => setField('requireApproval', v)}
          />
        </div>

        <div className={styles.switchRow}>
          <div>
            <strong>Kích hoạt nguồn</strong>
            <span>Cho phép đồng bộ khi bấm Đồng bộ tất cả nguồn</span>
          </div>
          <Switch checked={form.isActive} onChange={(v) => setField('isActive', v)} />
        </div>
      </div>
    </Modal>
  )
}

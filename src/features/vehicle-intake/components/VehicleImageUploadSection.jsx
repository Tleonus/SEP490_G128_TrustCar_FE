/**
 * Phần upload ảnh xe trong trang Nhập xe & Thẩm định.
 * - Chọn nhiều ảnh (kéo-thả hoặc bấm chọn)
 * - Gắn sao chọn ảnh chính (thay vì tự động ảnh đầu)
 * - Nút xóa tất cả ảnh
 * - Xóa từng ảnh
 */

import { useRef, useState } from 'react'
import { Button, Popconfirm } from 'antd'
import { DeleteOutlined, InboxOutlined, StarFilled, StarOutlined } from '@ant-design/icons'
import { validateImageFiles } from '../../car-images/utils/validateImageFiles'
import {
  ACCEPTED_IMAGE_TYPES,
  MAX_FILES_PER_REQUEST,
  MAX_FILE_BYTES,
  MAX_IMAGES_PER_CAR,
} from '../../car-images/constants/carImageConstants'
import Icon from './VehicleIntakeIcon'
import styles from '../styles/VehicleImageUpload.module.css'

const MB = Math.round(MAX_FILE_BYTES / (1024 * 1024))

export default function VehicleImageUploadSection({ images = [], onImagesChange }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [errors, setErrors] = useState([])

  const canUploadMore = images.length < MAX_IMAGES_PER_CAR
  const primaryIndex = images.findIndex((img) => img.isPrimary)

  function handleFiles(fileList) {
    if (!fileList?.length) return
    setErrors([])

    const { accepted, errors: validationErrors } = validateImageFiles(Array.from(fileList), {
      currentCount: images.length,
    })

    if (validationErrors.length > 0) {
      setErrors(validationErrors)
    }

    if (accepted.length > 0) {
      const newImages = accepted.map((file, index) => ({
        file,
        url: URL.createObjectURL(file),
        isPrimary: images.length === 0 && index === 0, // Ảnh đầu tiên là chính nếu chưa có ảnh nào
        _tempId: `temp-${Date.now()}-${index}`,
      }))
      onImagesChange?.([...images, ...newImages])
    }
  }

  function handleInputChange(event) {
    handleFiles(event.target.files)
    event.target.value = ''
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    if (!canUploadMore) return
    handleFiles(event.dataTransfer?.files)
  }

  function handleRemove(index) {
    const nextImages = images.filter((_, i) => i !== index)
    // Nếu xóa ảnh chính và còn ảnh khác, chọn ảnh đầu tiên làm chính
    if (images[index]?.isPrimary && nextImages.length > 0) {
      nextImages[0] = { ...nextImages[0], isPrimary: true }
    }
    onImagesChange?.(nextImages)
  }

  function handleRemoveAll() {
    images.forEach((img) => {
      if (img.url?.startsWith('blob:')) {
        URL.revokeObjectURL(img.url)
      }
    })
    onImagesChange?.([])
    setErrors([])
  }

  function handleSetPrimary(index) {
    const nextImages = images.map((img, i) => ({
      ...img,
      isPrimary: i === index,
    }))
    onImagesChange?.(nextImages)
  }

  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <div>
          <h3>Ảnh xe <span className={styles.optional}>Tuỳ chọn</span></h3>
          <p>Upload ảnh xe để hiển thị trên trang chi tiết. Chọn ảnh chính bằng cách bấm vào ngôi sao.</p>
        </div>
        {images.length > 0 && (
          <Popconfirm
            title="Xóa tất cả ảnh?"
            description="Toàn bộ ảnh đã chọn sẽ bị xóa."
            okText="Xóa tất cả"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
            onConfirm={handleRemoveAll}
          >
            <Button danger icon={<DeleteOutlined />} size="small">
              Xóa tất cả
            </Button>
          </Popconfirm>
        )}
      </div>

      <div
        className={[
          styles.dropzone,
          dragging ? styles.dropzoneActive : '',
          !canUploadMore ? styles.dropzoneDisabled : '',
        ].filter(Boolean).join(' ')}
        onDragOver={(event) => {
          event.preventDefault()
          if (canUploadMore) setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => {
          if (canUploadMore) inputRef.current?.click()
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            if (canUploadMore) inputRef.current?.click()
          }
        }}
        aria-label="Chọn hoặc kéo-thả ảnh để tải lên"
      >
        <InboxOutlined className={styles.dropIcon} />
        <p className={styles.dropTitle}>
          {canUploadMore
            ? 'Kéo thả ảnh vào đây, hoặc bấm để chọn file'
            : `Đã đủ ${MAX_IMAGES_PER_CAR} ảnh`}
        </p>
        <p className={styles.dropHint}>
          JPG, PNG, WEBP · tối đa {MAX_FILES_PER_REQUEST} ảnh/lần, {MB} MB/ảnh · {images.length}/{MAX_IMAGES_PER_CAR} ảnh
        </p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES}
          multiple
          hidden
          onChange={handleInputChange}
          aria-label="Chọn file ảnh để tải lên"
        />
      </div>

      {errors.length > 0 && (
        <div className={styles.errorBox}>
          <Icon name="info" size={16} />
          <div>
            <strong>Không thêm được một số ảnh</strong>
            <ul>
              {errors.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {images.length > 0 && (
        <div className={styles.grid}>
          {images.map((image, index) => (
            <figure key={image._tempId || image._id || index} className={styles.tile}>
              <img src={image.url} alt={`Ảnh xe ${index + 1}`} loading="lazy" />
              <button
                type="button"
                className={[styles.starBtn, image.isPrimary ? styles.starActive : ''].filter(Boolean).join(' ')}
                onClick={() => handleSetPrimary(index)}
                aria-label={image.isPrimary ? 'Ảnh chính' : 'Chọn làm ảnh chính'}
                title={image.isPrimary ? 'Ảnh chính' : 'Chọn làm ảnh chính'}
              >
                {image.isPrimary ? <StarFilled /> : <StarOutlined />}
              </button>
              <Popconfirm
                title="Xóa ảnh này?"
                description={image.isPrimary ? 'Ảnh chính sẽ được thay bằng ảnh đầu tiên còn lại.' : null}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
                onConfirm={() => handleRemove(index)}
              >
                <Button
                  danger
                  type="primary"
                  size="small"
                  icon={<DeleteOutlined />}
                  className={styles.deleteBtn}
                  aria-label={`Xóa ảnh ${index + 1}`}
                />
              </Popconfirm>
              <figcaption className={styles.tileIndex}>{index + 1}</figcaption>
            </figure>
          ))}
        </div>
      )}

      {primaryIndex >= 0 && (
        <p className={styles.primaryNote}>
          Ảnh chính (đánh dấu sao) sẽ là ảnh đầu tiên hiển thị trên trang chi tiết xe.
        </p>
      )}
    </section>
  )
}

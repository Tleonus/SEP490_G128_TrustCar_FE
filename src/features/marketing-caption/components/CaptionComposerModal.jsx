/**
 * KAN-69 – Modal "Tạo bài đăng Facebook" mở từ cột Thao tác của bảng kho xe.
 *
 * Luồng: mở modal → tự gọi Backend (KAN-68) một lần để soạn 3 phương án caption
 * → xem trước khung bài đăng (ảnh + caption + hashtag) → Copy từng phương án,
 * "Đăng lên Facebook" (KAN-91, Backend gọi Graph API đăng thật và trả post link),
 * hoặc "Mở Facebook (thủ công)" để tự dán bài như trước.
 *
 * Chỉ tự gọi đúng một lần cho mỗi lần mở: mỗi lượt gọi tính vào hạn mức 20 lượt/ngày của
 * Backend, nên người dùng muốn tạo lại phải bấm nút "Tạo lại caption".
 */

import { useEffect, useRef, useState } from 'react'
import { App, Alert, Button, Input, Modal, Radio, Segmented } from 'antd'
import {
  CheckCircleOutlined,
  EditOutlined,
  FacebookFilled,
  ReloadOutlined,
  SendOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { useCaptionSuggestions } from '../hooks/useCaptionSuggestions'
import CaptionOptionCard from './CaptionOptionCard'
import FacebookPostPreview from './FacebookPostPreview'
import AiDisclaimer from '../../../components/common/AiDisclaimer'
import { AI_DISCLAIMER_CAPTION } from '../../../constants/aiDisclaimer'
import { publishCaptionToFacebook } from '../api/captionApi'
import { publishErrorMessage } from '../utils/captionErrors'
import { captionToClipboard, normalizeHashtags } from '../utils/captionText'
import { getCoverImage } from '../../../utils/car'
import {
  FACEBOOK_COMPOSER_URL,
  LENGTH_OPTIONS,
  SOURCE_NOTE,
  TONE_PRESETS,
} from '../constants/captionConstants'
import styles from '../styles/CaptionComposer.module.css'

/**
 * Ảnh cho khung preview: ảnh truyền vào (ảnh chính trong gallery của xe) → gợi ý của AI → ảnh bìa.
 * Không còn ảnh chia sẻ riêng vì Backend chưa có endpoint lưu; ảnh chính là ảnh crawler dùng.
 */
function previewImageUrl(car, imageSuggestion, preferredUrl) {
  const preferred = typeof preferredUrl === 'string' ? preferredUrl.trim() : ''
  if (preferred) return preferred
  const suggested = imageSuggestion?.url
  if (typeof suggested === 'string' && suggested.trim()) return suggested.trim()
  return getCoverImage(car)?.url || null
}

export default function CaptionComposerModal({ open, car, onClose, imageUrl: preferredImageUrl }) {
  const { message } = App.useApp()
  const {
    presetId, setPresetId, length, setLength, lengthLocked,
    options, hashtags, imageSuggestion, source, cached,
    loading, error, generate,
  } = useCaptionSuggestions(car?._id)
  const [chosenIndex, setChosenIndex] = useState(0)
  // Ô sửa caption thủ công
  const [editing, setEditing] = useState(false)
  const [editedCaption, setEditedCaption] = useState('')
  // Chọn nhiều ảnh để đăng
  const [selectedImages, setSelectedImages] = useState([]) // Array of image URLs theo thứ tự chọn
  // KAN-91: trạng thái đăng thật lên Facebook Page.
  const [publishing, setPublishing] = useState(false)
  const [published, setPublished] = useState(null) // { postId, permalinkUrl, key }
  const [publishError, setPublishError] = useState(null)

  // Không cần effect đồng bộ: nếu danh sách mới ngắn hơn thì kẹp lại khi đọc.
  const selectedIndex = options.length ? Math.min(chosenIndex, options.length - 1) : 0
  const selectedCaption = options[selectedIndex] ?? null

  // Caption cuối cùng để hiển thị: nếu đang sửa thì dùng editedCaption, không thì dùng selectedCaption
  const finalCaption = editing ? editedCaption : selectedCaption

  const imageUrl = previewImageUrl(car, imageSuggestion, preferredImageUrl)
  const tags = normalizeHashtags(hashtags)

  // Cùng một phương án thì không đăng lặp lại (mỗi lần đăng là một bài thật trên Page).
  const publishKey = finalCaption ? `${selectedIndex}|${finalCaption}` : null
  const alreadyPublished = Boolean(published && published.key === publishKey)

  /** Đổi phương án: xoá kết quả/lỗi của lần đăng trước để không gây hiểu nhầm. */
  function selectOption(index) {
    setChosenIndex(index)
    setEditing(false)
    setEditedCaption('')
    setPublishError(null)
    if (published && published.key !== `${index}|${options[index]}`) setPublished(null)
  }

  /** Bật chế độ sửa caption */
  function startEditing() {
    setEditing(true)
    setEditedCaption(selectedCaption || '')
  }

  /** Hủy sửa, quay về caption gốc */
  function cancelEditing() {
    setEditing(false)
    setEditedCaption('')
  }

  // Tự soạn caption ngay khi mở modal để không phải bấm thêm một bước.
  // Chỉ chạy một lần cho mỗi lần mở (StrictMode gọi effect 2 lần, và mỗi lượt gọi tốn một
  // suất trong hạn mức 20 lượt/ngày của Backend), nên chặn bằng ref và reset khi đóng.
  const autoRunRef = useRef(false)
  useEffect(() => {
    if (!open) {
      autoRunRef.current = false
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset ảnh đã chọn khi modal đóng (prop open đổi)
      setSelectedImages([]) // Reset selected images khi đóng modal
      return
    }
    if (autoRunRef.current || !car?._id) return
    autoRunRef.current = true
    // Mặc định chọn ảnh đầu tiên (primary hoặc ảnh đầu trong gallery)
    const carImages = car?.images || []
    if (carImages.length > 0) {
      const primaryImage = carImages.find(img => img.isPrimary) || carImages[0]
      setSelectedImages([primaryImage.url])
    }
    generate()
  }, [open, car?._id, car?.images, generate])

  async function handleGenerate() {
    setChosenIndex(0)
    setEditing(false)
    setEditedCaption('')
    setPublished(null)
    setPublishError(null)
    const result = await generate()
    if (result.ok) message.success(`Đã tạo ${result.count} phương án caption`)
  }

  /**
   * Toggle chọn/bỏ chọn ảnh. Giữ thứ tự chọn.
   */
  function toggleImageSelection(imageUrl) {
    setSelectedImages(prev => {
      const index = prev.indexOf(imageUrl)
      if (index >= 0) {
        // Đã chọn → bỏ chọn
        return prev.filter(url => url !== imageUrl)
      } else {
        // Chưa chọn → thêm vào cuối
        return [...prev, imageUrl]
      }
    })
  }

  /**
   * KAN-91 – Đăng thật lên Facebook Page qua Backend. Chỉ báo thành công khi Backend trả
   * postId/permalink của Graph API; mọi lỗi (thiếu cấu hình, token hết hạn…) hiện nguyên nhân.
   */
  async function handlePublish() {
    if (!finalCaption || publishing || alreadyPublished) return
    if (selectedImages.length === 0) {
      message.error('Vui lòng chọn ít nhất 1 ảnh để đăng')
      return
    }
    const key = publishKey
    setPublishing(true)
    setPublishError(null)
    try {
      const result = await publishCaptionToFacebook(
        car?._id,
        captionToClipboard(finalCaption, tags),
        selectedImages // Gửi mảng URLs theo thứ tự đã chọn
      )
      setPublished({ ...result, key })
      message.success('Đã đăng bài lên Facebook Page')
    } catch (err) {
      setPublishError(publishErrorMessage(err))
    } finally {
      setPublishing(false)
    }
  }

  // Đăng thủ công: chỉ mở Facebook ở tab mới, người dùng tự dán caption đã Copy.
  function handleOpenFacebook() {
    window.open(FACEBOOK_COMPOSER_URL, '_blank', 'noopener,noreferrer')
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={(
        <span className={styles.modalTitle}>
          <FacebookFilled className={styles.modalIcon} aria-hidden="true" /> Tạo bài đăng Facebook
        </span>
      )}
      width={1080}
      centered
      destroyOnHidden
      footer={null}
    >
      <div className={styles.layout}>
        <div className={styles.controls}>
          <div className={styles.field}>
            <span className={styles.fieldLabel} id="caption-tone-label">Giọng điệu</span>
            <Segmented
              aria-labelledby="caption-tone-label"
              block
              value={presetId}
              onChange={setPresetId}
              options={TONE_PRESETS.map((item) => ({ value: item.presetId, label: item.label }))}
            />
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel} id="caption-length-label">Độ dài</span>
            <Radio.Group
              aria-labelledby="caption-length-label"
              optionType="button"
              buttonStyle="solid"
              value={lengthLocked ? 'short' : length}
              disabled={lengthLocked}
              onChange={(event) => setLength(event.target.value)}
              options={LENGTH_OPTIONS}
            />
            {lengthLocked && (
              <span className={styles.fieldHint}>Giọng "Ngắn gọn" luôn dùng độ dài ngắn.</span>
            )}
          </div>

          <Button
            type="primary"
            icon={loading ? <ReloadOutlined /> : <ThunderboltOutlined />}
            loading={loading}
            onClick={handleGenerate}
            className={styles.generateBtn}
          >
            {options.length ? 'Tạo lại caption' : 'Tạo caption'}
          </Button>

          {error && <Alert type="error" showIcon title="Không tạo được caption" description={error} />}

          {options.length > 0 && (
            <>
              <AiDisclaimer variant="strip" text={AI_DISCLAIMER_CAPTION} />
              <p className={styles.resultNote}>
                {SOURCE_NOTE[source] || 'Ba phương án do Backend trả về.'}
                {cached ? ' Nội dung lấy từ bản đã lưu vì thông tin xe chưa đổi.' : ''}
              </p>
              <div className={styles.options}>
                {options.map((caption, index) => (
                  <CaptionOptionCard
                    key={`${index}-${caption.slice(0, 24)}`}
                    index={index}
                    caption={caption}
                    hashtags={tags}
                    selected={index === selectedIndex}
                    onSelect={() => selectOption(index)}
                  />
                ))}
              </div>

              {selectedCaption && (
                <div className={styles.editSection}>
                  {!editing ? (
                    <Button
                      icon={<EditOutlined />}
                      onClick={startEditing}
                      className={styles.editBtn}
                    >
                      Sửa caption
                    </Button>
                  ) : (
                    <>
                      <Input.TextArea
                        value={editedCaption}
                        onChange={(e) => setEditedCaption(e.target.value)}
                        placeholder="Nhập caption của bạn..."
                        autoSize={{ minRows: 4, maxRows: 8 }}
                        className={styles.editTextarea}
                      />
                      <div className={styles.editActions}>
                        <Button size="small" onClick={cancelEditing}>
                          Hủy
                        </Button>
                        <Button
                          type="primary"
                          size="small"
                          onClick={() => setEditing(false)}
                        >
                          Xong
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* Chọn ảnh để đăng */}
          {car?.images && car.images.length > 0 && (
            <div className={styles.imageSelection}>
              <span className={styles.fieldLabel}>Chọn ảnh đăng ({selectedImages.length} ảnh)</span>
              <div className={styles.imageGrid}>
                {car.images.map((image, index) => {
                  const isSelected = selectedImages.includes(image.url)
                  const orderNumber = isSelected ? selectedImages.indexOf(image.url) + 1 : null
                  return (
                    <div
                      key={image._id || index}
                      className={`${styles.imageItem} ${isSelected ? styles.selected : ''}`}
                      onClick={() => toggleImageSelection(image.url)}
                    >
                      <img src={image.url} alt={`Xe ${index + 1}`} className={styles.imageThumbnail} />
                      <div className={styles.imageCheckbox}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleImageSelection(image.url)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </div>
                      {isSelected && <div className={styles.imageOrder}>{orderNumber}</div>}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <aside className={styles.previewPane}>
          <span className={styles.previewLabel}>Xem trước bài đăng</span>
          <FacebookPostPreview
            car={car}
            imageUrl={selectedImages[0] || imageUrl}
            caption={finalCaption}
            hashtags={tags}
          />

          {/* KAN-91: đăng thật lên Page qua Graph API; chỉ báo thành công khi có postId từ Facebook. */}
          <Button
            type="primary"
            icon={<CheckCircleOutlined />}
            onClick={handlePublish}
            loading={publishing}
            disabled={!finalCaption || alreadyPublished}
            className={styles.publishBtn}
          >
            {alreadyPublished ? 'Đã đăng phương án này' : 'Đăng lên Facebook'}
          </Button>

          {published && (
            <div className={styles.publishResult} role="status">
              <span className={styles.publishTitle}>
                <CheckCircleOutlined aria-hidden /> Đã đăng lên Facebook Page
              </span>
              <span className={styles.publishMeta}>Mã bài viết: {published.postId}</span>
              {published.permalinkUrl && (
                <a
                  className={styles.publishLink}
                  href={published.permalinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Xem bài viết trên Facebook
                </a>
              )}
            </div>
          )}

          {publishError && (
            <Alert
              type="error"
              showIcon
              title="Không đăng được bài lên Facebook"
              description={publishError}
            />
          )}

          <Button
            icon={<SendOutlined />}
            onClick={handleOpenFacebook}
            className={styles.openFbBtn}
          >
            Mở Facebook (thủ công)
          </Button>
          <p className={styles.previewHint}>
            "Đăng lên Facebook" gửi phương án đang chọn tới Backend để đăng ảnh + caption lên Page
            qua Graph API. Nếu Page chưa được cấu hình, lỗi cấu hình sẽ hiện ở trên. Nút
            "Mở Facebook (thủ công)" chỉ mở Facebook ở tab mới để tự dán bài như trước.
          </p>
        </aside>
      </div>
    </Modal>
  )
}

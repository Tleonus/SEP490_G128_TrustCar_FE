import { useCallback, useEffect, useRef, useState } from 'react'
import { CameraOutlined, DeleteOutlined, PictureOutlined, ReloadOutlined } from '@ant-design/icons'
import { Button, Image, Tag } from 'antd'
import { FormField } from './DynamicField'
import { liveValuationApi } from './liveValuationApi'
import PhotoIllustration from './PhotoIllustration'
import { PHOTO_TYPES, photoIdsOf, roomFor } from './photoRules'
import { useLoad } from './useLoad'
import styles from './PhotoSection.module.css'

const ACCEPT = PHOTO_TYPES.join(',')

/** Ảnh đã lưu từ lần trước, đọc qua API vì không có đường dẫn công khai. */
export function SavedPhoto({ assessmentId, evidenceId, alt }) {
  const load = useCallback((options) => liveValuationApi.readEvidence(assessmentId, evidenceId, options), [assessmentId, evidenceId])
  const { data: blob, error, reload } = useLoad(load)
  const [url, setUrl] = useState(null)
  useEffect(() => {
    if (!blob) return undefined
    const next = URL.createObjectURL(blob)
    const frame = requestAnimationFrame(() => setUrl(next))
    return () => {
      cancelAnimationFrame(frame)
      URL.revokeObjectURL(next)
    }
  }, [blob])
  if (url) return <Image src={url} alt={alt} width="100%" />
  if (error) return <Button type="text" size="small" icon={<ReloadOutlined />} onClick={reload}>Mở lại ảnh</Button>
  return <span role="status">Đang mở ảnh…</span>
}

function SentPhoto({ id, alt, preview, assessmentId, removing, disabled, onRetake, onRemove }) {
  return (
    <li className={styles.tile}>
      <div className={styles.frame} data-dimmed={removing}>
        {preview ? <Image src={preview} alt={alt} width="100%" /> : <SavedPhoto assessmentId={assessmentId} evidenceId={id} alt={alt} />}
      </div>
      <div className={styles.tileActions}>
        <Button size="small" icon={<CameraOutlined />} disabled={disabled || removing} onClick={onRetake} aria-label={`Chụp lại ${alt}`}>Chụp lại</Button>
        <Button size="small" icon={<DeleteOutlined />} loading={removing} disabled={disabled} onClick={onRemove} aria-label={`Xóa ${alt}`}>Xóa</Button>
      </div>
    </li>
  )
}

function PendingPhoto({ item, alt, disabled, onRetry, onDismiss }) {
  const failed = item.status === 'failed'
  const unusable = failed && !item.canRetry
  return (
    <li className={styles.tile}>
      <div className={styles.frame} data-dimmed={!failed} data-failed={failed}>
        {unusable ? <PictureOutlined aria-hidden="true" /> : <img src={item.url} alt={alt} />}
        {!failed && <span className={styles.sending}>{item.status === 'sending' ? 'Đang gửi…' : 'Chờ gửi'}</span>}
      </div>
      {failed && <>
        <p className={styles.error} role="alert">{item.message}</p>
        <div className={styles.tileActions}>
          {item.canRetry && <Button size="small" icon={<ReloadOutlined />} disabled={disabled} onClick={onRetry} aria-label={`Thử lại ${alt}`}>Thử lại</Button>}
          <Button size="small" icon={<DeleteOutlined />} disabled={disabled} onClick={onDismiss} aria-label={`Bỏ ${alt}`}>Bỏ</Button>
        </div>
      </>}
    </li>
  )
}

/**
 * Một ô ảnh: hướng dẫn và hình minh họa luôn hiện, ảnh đã chọn nằm ngay cạnh để khách tự so.
 * `note` là ô ghi chú, chỉ hiện khi mục đã có ảnh.
 * `action` thay nhãn bắt buộc hoặc tự chọn; `children` là ô nhập thêm của mục đó.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F22
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F23
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F24
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F109
 */
export default function PhotoField({ field, answers, uploads, assessmentId, missing, disabled, touch, note, onNote, action, children }) {
  const camera = useRef(null)
  const gallery = useRef(null)
  const replacing = useRef(null)
  const { id, label, required, guidance, illustration, config } = field
  const ids = photoIdsOf(answers, id)
  const pending = uploads.pending.filter((item) => item.fieldId === id)
  const room = roomFor(field, answers, pending.length)
  const error = uploads.errors[id] || (missing && !ids.length && !pending.length ? 'Còn thiếu ảnh này.' : '')
  const names = { title: `photo-${id}-title`, guide: `photo-${id}-guide`, error: `photo-${id}-error` }

  function choose(event) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const old = replacing.current
    replacing.current = null
    if (!files.length) return
    uploads.setError(id, '')
    if (old) {
      uploads.add(id, files.slice(0, 1), { replaces: old, full: room === 0 })
      return
    }
    if (files.length > room) uploads.setError(id, `Mục này nhận tối đa ${config.maxCount} ảnh nên chỉ lấy ${room} ảnh đầu.`)
    uploads.add(id, files.slice(0, room))
  }

  function open(input, replaces = null) {
    replacing.current = replaces
    input.current.click()
  }

  return (
    <li className={styles.card} data-field={id} data-invalid={Boolean(error)} tabIndex={-1} role="group"
      aria-labelledby={names.title} aria-describedby={`${names.guide}${error ? ` ${names.error}` : ''}`}>
      <div className={styles.cardHead}>
        <h4 id={names.title}>{label}</h4>
        {action ?? <Tag color={required ? 'blue' : undefined}>{required ? 'Bắt buộc' : 'Tự chọn'}</Tag>}
      </div>
      {children}
      <p id={names.guide} className={styles.guide}>{guidance}</p>
      <ul className={styles.tiles}>
        <li className={styles.tile}><PhotoIllustration name={illustration} /></li>
        {ids.map((photoId, index) => (
          <SentPhoto key={photoId} id={photoId} alt={`ảnh ${label} ${index + 1}`} preview={uploads.previews[photoId]} assessmentId={assessmentId}
            removing={uploads.removing.includes(photoId)} disabled={disabled}
            onRetake={() => open(touch ? camera : gallery, photoId)} onRemove={() => uploads.remove(id, photoId)} />
        ))}
        {pending.map((item, index) => (
          <PendingPhoto key={item.key} item={item} alt={`ảnh ${label} ${ids.length + index + 1}`} disabled={disabled}
            onRetry={() => uploads.retry(item.key)} onDismiss={() => uploads.dismiss(item.key)} />
        ))}
      </ul>
      {error && <p id={names.error} className={styles.error}>{error}</p>}
      {note && ids.length > 0 && <FormField field={note} label="Ghi chú cho ảnh này (không bắt buộc)" value={answers[note.id]} disabled={disabled} onChange={onNote} />}
      <div className={styles.cardActions}>
        {touch && <Button type={required && !ids.length ? 'primary' : 'default'} icon={<CameraOutlined />} disabled={disabled || !room}
          onClick={() => open(camera)} aria-label={`Chụp ảnh ${label}`}>Chụp ảnh</Button>}
        <Button icon={<PictureOutlined />} disabled={disabled || !room} onClick={() => open(gallery)} aria-label={`Chọn ảnh có sẵn cho ${label}`}>
          {touch ? 'Chọn ảnh có sẵn' : 'Chọn ảnh'}
        </Button>
        <small>{room ? `Tối đa ${config.maxCount} ảnh` : `Đã đủ ${config.maxCount} ảnh`}</small>
      </div>
      <input ref={camera} hidden type="file" accept={ACCEPT} capture="environment" onChange={choose} data-role="camera" />
      <input ref={gallery} hidden type="file" accept={ACCEPT} multiple={config.maxCount > 1} onChange={choose} data-role="gallery" />
    </li>
  )
}

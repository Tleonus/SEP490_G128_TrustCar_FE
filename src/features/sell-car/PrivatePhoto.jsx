import { cloneElement, useCallback, useEffect, useState } from 'react'
import { CameraOutlined, ReloadOutlined } from '@ant-design/icons'
import { Button, Image } from 'antd'
import { useLoad } from './useLoad'
import styles from './SellCar.module.css'

/** URL của bản nhỏ đang hiện → hàm tải ảnh gốc, để khung phóng to biết phải xin ảnh nào. */
const originals = new Map()

function useObjectUrl(blob) {
  const [shown, setShown] = useState(null)
  useEffect(() => {
    if (!blob) return undefined
    const url = URL.createObjectURL(blob)
    const frame = requestAnimationFrame(() => setShown({ blob, url }))
    return () => {
      cancelAnimationFrame(frame)
      URL.revokeObjectURL(url)
    }
  }, [blob])
  return shown?.blob === blob ? shown?.url : undefined
}

/** Hiện bản nhỏ ngay, rồi thay bằng ảnh gốc khi tải xong. Lỗi thì vẫn còn bản nhỏ để xem. */
function OriginalPhoto({ node, load }) {
  const { data } = useLoad(load)
  const url = useObjectUrl(data)
  return url ? cloneElement(node, { src: url }) : node
}

const renderOriginal = (node, { image }) => {
  const load = originals.get(image.url)
  return load ? <OriginalPhoto key={image.url} node={node} load={load} /> : node
}

const PREVIEW = { imageRender: renderOriginal }

/** Nhóm ảnh xem phóng to và chuyển qua lại được. */
export function PhotoGroup({ children }) {
  return <Image.PreviewGroup preview={PREVIEW}>{children}</Image.PreviewGroup>
}

/**
 * Ảnh chỉ đọc được qua API có đăng nhập. Trang hiện bản nhỏ; ảnh gốc chỉ tải khi bấm phóng to.
 * `read` nhận { signal, size } và phải được bọc useCallback. `size` là 'thumb' hoặc 'view'.
 */
export function PrivatePhoto({ read, label, size = 'thumb', waiting }) {
  const load = useCallback((options) => read({ ...options, size }), [read, size])
  const { data, error, reload } = useLoad(load)
  const url = useObjectUrl(data)
  useEffect(() => {
    if (!url) return undefined
    originals.set(url, read)
    return () => { originals.delete(url) }
  }, [url, read])
  if (error) return <Button size="small" icon={<ReloadOutlined />} onClick={reload}>Tải lại ảnh</Button>
  if (!url) return waiting ?? <span className={styles.photoPlaceholder}><CameraOutlined aria-hidden="true" /></span>
  return <Image src={url} alt={label} width="100%" rootClassName={styles.zoomPhoto} preview={PREVIEW} />
}

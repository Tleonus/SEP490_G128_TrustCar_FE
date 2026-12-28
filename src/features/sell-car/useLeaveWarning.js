import { useEffect } from 'react'

/** Hỏi lại khi đóng tab, tải lại trang hoặc bấm một đường dẫn trong lúc còn nội dung chưa lưu. */
export function useLeaveWarning(active, text) {
  useEffect(() => {
    if (!active) return undefined
    const onUnload = (event) => event.preventDefault()
    function onClick(event) {
      const link = event.target.closest?.('a[href]')
      if (!link || link.target === '_blank' || event.ctrlKey || event.metaKey || link.protocol === 'tel:') return
      if (!window.confirm(text)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [active, text])
}

export function focusField(id) {
  const target = document.getElementById(id)
  target?.scrollIntoView({ block: 'center' })
  target?.focus({ preventScroll: true })
}

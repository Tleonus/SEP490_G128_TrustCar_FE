import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchAnalyticsOverview } from '../api/analyticsApi'

/** Chuyển lỗi axios/BE thành thông điệp tiếng Việt cho người dùng. */
function analyticsErrorMessage(error) {
  const status = error?.response?.status
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
  if (status === 403) return 'Bạn không có quyền xem phân tích.'
  if (status >= 500) return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.'
  if (error?.code === 'ERR_NETWORK') return 'Không kết nối được máy chủ.'
  return 'Không tải được số liệu phân tích. Vui lòng thử lại.'
}

const DEFAULT_DAYS = 180

function defaultRange() {
  const to = new Date()
  const from = new Date(to.getTime() - DEFAULT_DAYS * 24 * 60 * 60 * 1000)
  return { from, to }
}

/**
 * KAN-100 — Hook nạp số liệu phân tích Admin, có debounce khi đổi range.
 *
 * Trả về `{ data, loading, error, range, setRange, reload }`. `setRange` nhận
 * `{from, to}` dạng Date hoặc null (để reset về default). Nếu cả hai null thì
 * range quay về mặc định 180 ngày tới hôm nay.
 * `enabled = false` (người không phải MANAGER): không gọi API, tránh 403 vô ích.
 */
export function useAnalyticsOverview({ enabled = true } = {}) {
  const [range, setRangeState] = useState(defaultRange)
  const [response, setResponse] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [debouncedRange, setDebouncedRange] = useState(range)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedRange(range), 300)
    return () => clearTimeout(timer)
  }, [range])

  useEffect(() => {
    if (!enabled) return undefined
    const controller = new AbortController()
    const request = { range: debouncedRange, reloadKey }
    fetchAnalyticsOverview(debouncedRange, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResponse({ ...request, data, error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
          setResponse((previous) => ({ ...request, data: previous?.data ?? null, error: null }))
        } else {
          setResponse({ ...request, data: null, error: analyticsErrorMessage(error) })
        }
      })

    return () => controller.abort()
  }, [enabled, debouncedRange, reloadKey])

  const loading = enabled && (response?.range !== debouncedRange || response?.reloadKey !== reloadKey)
  const data = response?.data ?? null
  const error = loading || !response ? null : response.error

  const setRange = useCallback((next) => {
    if (!next || (!next.from && !next.to)) {
      setRangeState(defaultRange())
      return
    }
    setRangeState((prev) => ({ ...prev, ...next }))
  }, [])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])

  return useMemo(() => ({ data, loading, error, range, setRange, reload }),
    [data, loading, error, range, setRange, reload])
}

export default useAnalyticsOverview

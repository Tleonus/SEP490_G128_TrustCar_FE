import { useCallback, useEffect, useState } from 'react'
import { useRunOnce } from '../test-drive-booking/hooks/useRunOnce'
import { useLoad } from '../sell-car/useLoad'
import { needsFreshCopy, purchaseErrorText } from './purchaseRules'

/**
 * Một đơn mua đang mở: tải, tải lại khi quay về tab, và chạy từng thao tác một lần.
 * Đơn vừa đổi ở nơi khác thì tải bản mới và báo, không ghi đè.
 *
 * @ears .sdd/features/car-purchase/SPEC.md#REQ-F17
 * @param {(options: { signal: AbortSignal }) => Promise<object>} load  Phải bọc useCallback.
 */
export function usePurchaseRecord(load) {
  const { loading, data: request, error, reload, setData } = useLoad(load)
  const { busy, run } = useRunOnce()
  const [message, setMessage] = useState(null)

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [reload])

  const show = useCallback((type, title) => setMessage({ type, title }), [])

  /**
   * `call` trả về đơn mới. Trả `true` khi xong; lỗi thì hiện câu báo và trả lỗi để nơi gọi xử lý thêm.
   * @param {() => Promise<object>} call
   * @param {string} [done]
   */
  async function act(call, done) {
    let result
    await run(async () => {
      setMessage(null)
      try {
        setData(await call())
        if (done) show('success', done)
        result = true
      } catch (failure) {
        show(needsFreshCopy(failure) ? 'warning' : 'error', purchaseErrorText(failure))
        if (needsFreshCopy(failure)) reload()
        result = failure
      }
    })
    return result
  }

  return { loading, request, error, reload, busy, act, message, show, clear: () => setMessage(null) }
}

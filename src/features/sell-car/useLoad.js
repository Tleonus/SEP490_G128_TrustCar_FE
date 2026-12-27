import { useCallback, useEffect, useState } from 'react'

/**
 * Tải dữ liệu của một màn hình: đang tải, lỗi kèm thử lại, và dữ liệu cũ vẫn hiện khi tải lại.
 * `load` phải được bọc useCallback; đổi `load` nghĩa là xem dữ liệu khác.
 *
 * @param {(options: { signal: AbortSignal }) => Promise<any>} load
 */
export function useLoad(load) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({})

  useEffect(() => {
    const controller = new AbortController()
    const finish = (outcome) => {
      if (!controller.signal.aborted) {
        setResult((current) => ({ data: current.load === load ? current.data : undefined, ...outcome, load, attempt }))
      }
    }
    load({ signal: controller.signal }).then((data) => finish({ data, error: null }), (error) => finish({ error }))
    return () => controller.abort()
  }, [load, attempt])

  const reload = useCallback(() => setAttempt((current) => current + 1), [])
  const setData = useCallback((data) => setResult((current) => ({ ...current, data, error: null })), [])
  const current = result.load === load
  const loading = !current || result.attempt !== attempt
  return { loading, data: current ? result.data : undefined, error: loading ? null : result.error, reload, setData }
}

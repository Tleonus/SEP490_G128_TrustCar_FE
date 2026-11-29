import { useEffect, useState } from 'react'
import { getCars } from '../services/carService'

export function useCars(filters = {}) {
  const query = JSON.stringify(filters)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getCars(JSON.parse(query), { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ query, attempt, data })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ query, attempt, error: 'Không thể tải danh sách xe. Vui lòng thử lại.' })
        }
      })
    return () => controller.abort()
  }, [query, attempt])

  const current = result?.query === query && result.attempt === attempt ? result : null
  return {
    items: [],
    total: 0,
    ...current?.data,
    loading: !current,
    error: current?.error ?? null,
    retry: () => setAttempt((count) => count + 1),
  }
}

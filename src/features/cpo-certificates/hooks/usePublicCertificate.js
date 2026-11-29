import { useCallback, useEffect, useState } from 'react'
import { getPublicInspectionReport } from '../api/cpoCertificateApi'

/**
 * Chứng nhận công khai của một xe cho SCR-M05.
 * 404 nghĩa là xe không có chứng nhận công khai → report = null, không phải lỗi.
 *
 * @param {string|null} carKey  Mã xe hoặc ObjectId; null → chưa tải.
 * @returns {{ report: object|null, loading: boolean, failed: boolean, reload: () => void }}
 */
export function usePublicCertificate(carKey, certificateId) {
  const [state, setState] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const key = carKey ? [carKey, certificateId, attempt].join(':') : null

  useEffect(() => {
    if (!carKey) return undefined
    let active = true
    getPublicInspectionReport(carKey)
      .then((report) => active && setState({ key, report: report ?? null, loading: false, failed: false }))
      .catch((err) => {
        if (!active) return
        const notFound = err?.response?.status === 404
        setState({ key, report: null, loading: false, failed: !notFound })
      })
    return () => {
      active = false
    }
  }, [carKey, key])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  const current = key && state?.key === key ? state : { report: null, loading: Boolean(key), failed: false }
  return { ...current, reload }
}

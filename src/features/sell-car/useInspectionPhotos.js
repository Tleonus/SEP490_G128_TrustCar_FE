import { useCallback, useEffect, useRef, useState } from 'react'
import { preparePhoto } from './photoFile'
import { canRetryPhoto, photoErrorText } from './photoRules'
import { needsFreshCopy } from './sellRequestRules'

const newKey = () => globalThis.crypto?.randomUUID?.() || `photo-${Date.now()}-${Math.random().toString(16).slice(2)}`

/**
 * Ảnh của lần thẩm định thứ hai, của bản hợp đồng đã ký và của biên bản nhận xe. `api` có `add` và `remove`. Mỗi lần ghi đổi số bản của hồ sơ, nên ảnh được gửi lần lượt và số bản
 * mới nhất được giữ ngay khi backend trả lời, không chờ màn hình vẽ lại.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F33
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F50
 */
export function useInspectionPhotos(request, { api, onSaved, onConflict }) {
  const [pending, setPending] = useState([])
  const [removing, setRemoving] = useState([])
  const [errors, setErrors] = useState({})
  const [active, setActive] = useState(0)
  const latest = useRef({ api, onSaved, onConflict })
  const version = useRef(request.version)
  const jobs = useRef(new Map())
  const queue = useRef(Promise.resolve())
  const alive = useRef(true)

  useEffect(() => { latest.current = { api, onSaved, onConflict } })
  useEffect(() => { version.current = Math.max(version.current, request.version) }, [request.version])
  useEffect(() => {
    const files = jobs.current
    alive.current = true
    return () => { alive.current = false; files.forEach(({ url }) => { if (url) URL.revokeObjectURL(url) }) }
  }, [])

  const patch = useCallback((key, changes) => {
    setPending((current) => current.map((item) => (item.key === key ? { ...item, ...changes } : item)))
  }, [])
  const setError = useCallback((itemId, message) => setErrors((current) => ({ ...current, [itemId]: message })), [])

  const enqueue = useCallback((task) => {
    setActive((count) => count + 1)
    queue.current = queue.current.then(task).finally(() => setActive((count) => count - 1))
  }, [])

  const saved = useCallback((detail) => {
    version.current = detail.version
    latest.current.onSaved(detail)
  }, [])

  const drop = useCallback((key) => {
    const job = jobs.current.get(key)
    if (job?.url) URL.revokeObjectURL(job.url)
    jobs.current.delete(key)
    setPending((current) => current.filter((item) => item.key !== key))
  }, [])

  const send = useCallback(async (key) => {
    const job = jobs.current.get(key)
    if (!job) return
    patch(key, { status: 'sending', message: '' })
    try {
      job.photo ??= await job.ready
      saved(await latest.current.api.add(request.id, { version: version.current, itemId: job.itemId, file: job.photo }))
      drop(key)
    } catch (failure) {
      if (needsFreshCopy(failure)) latest.current.onConflict()
      patch(key, {
        status: 'failed', canRetry: canRetryPhoto(failure),
        message: needsFreshCopy(failure) ? 'Hồ sơ vừa thay đổi. Tải lại hồ sơ rồi thử lại.' : photoErrorText(failure),
      })
    }
  }, [drop, patch, request.id, saved])

  const add = useCallback((itemId, files) => {
    // Nén trước trong lúc ảnh khác đang gửi, và xem trước bằng ảnh đã nén: ảnh gốc 12 MP làm trang bị khựng.
    const items = files.map((file) => ({ key: newKey(), itemId, ready: preparePhoto(file), url: null }))
    items.forEach((job) => {
      jobs.current.set(job.key, job)
      job.ready.then((photo) => {
        if (!alive.current || !jobs.current.has(job.key)) return
        job.url = URL.createObjectURL(photo)
        patch(job.key, { url: job.url })
      }, () => {})
    })
    setPending((current) => [...current, ...items.map(({ key }) => ({ key, itemId, url: null, status: 'waiting', message: '' }))])
    items.forEach(({ key }) => enqueue(() => send(key)))
  }, [enqueue, patch, send])

  const retry = useCallback((key) => {
    patch(key, { status: 'waiting', message: '' })
    enqueue(() => send(key))
  }, [enqueue, patch, send])

  const remove = useCallback((itemId, photoId) => {
    setRemoving((current) => [...current, photoId])
    setError(itemId, '')
    enqueue(async () => {
      try {
        saved(await latest.current.api.remove(request.id, photoId, { version: version.current, itemId }))
      } catch (failure) {
        if (needsFreshCopy(failure)) latest.current.onConflict()
        setError(itemId, 'Chưa xóa được ảnh. Vui lòng thử lại.')
      } finally {
        setRemoving((current) => current.filter((id) => id !== photoId))
      }
    })
  }, [enqueue, request.id, saved, setError])

  return { pending, removing, errors, busy: active > 0, setError, add, retry, dismiss: drop, remove }
}

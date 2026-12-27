import { useCallback, useEffect, useRef, useState } from 'react'
import { liveValuationApi } from './liveValuationApi'
import { preparePhoto } from './photoFile'
import { canRetryPhoto, photoErrorText } from './photoRules'

const newKey = () => globalThis.crypto?.randomUUID?.() || `photo-${Date.now()}-${Math.random().toString(16).slice(2)}`

/**
 * Gửi và xóa ảnh lần lượt từng việc, vì hai lần ghi cùng lúc vào một bản nháp sẽ bị backend từ chối.
 * Ảnh lỗi ở lại trong danh sách để khách thử lại; các ảnh khác vẫn chạy tiếp.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F24
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F27
 */
export function usePhotoUploads(handlers) {
  const [pending, setPending] = useState([])
  const [previews, setPreviews] = useState({})
  const [removing, setRemoving] = useState([])
  const [errors, setErrors] = useState({})
  const latest = useRef(handlers)
  const jobs = useRef(new Map())
  const urls = useRef(new Set())
  const queue = useRef(Promise.resolve())
  const active = useRef(0)

  useEffect(() => { latest.current = handlers })
  useEffect(() => {
    const created = urls.current
    return () => { created.forEach((url) => URL.revokeObjectURL(url)) }
  }, [])

  const patch = useCallback((key, changes) => {
    setPending((current) => current.map((item) => (item.key === key ? { ...item, ...changes } : item)))
  }, [])
  const setError = useCallback((fieldId, message) => setErrors((current) => ({ ...current, [fieldId]: message })), [])

  const enqueue = useCallback((task) => {
    active.current += 1
    if (active.current === 1) latest.current.onBusyChange(true)
    queue.current = queue.current.then(task).finally(() => {
      active.current -= 1
      if (active.current === 0) latest.current.onBusyChange(false)
    })
  }, [])

  /** Ảnh đã được xóa ở nơi khác thì coi như xóa xong. */
  const removeSaved = useCallback(async (fieldId, id) => {
    try {
      await liveValuationApi.removeEvidence(await latest.current.ensureDraft(), id)
    } catch (failure) {
      if (failure?.response?.data?.code !== 'ASSESSMENT_EVIDENCE_NOT_FOUND') throw failure
    }
    latest.current.onRemoved(fieldId, id)
  }, [])

  const send = useCallback(async (key) => {
    const job = jobs.current.get(key)
    if (!job) return
    patch(key, { status: 'sending', message: '' })
    try {
      job.photo ??= await preparePhoto(job.file)
      if (job.replaces && job.full) {
        await removeSaved(job.fieldId, job.replaces)
        job.replaces = null
      }
      const { id } = await liveValuationApi.uploadEvidence(await latest.current.ensureDraft(), job.fieldId, job.photo)
      jobs.current.delete(key)
      setPreviews((current) => ({ ...current, [id]: job.url }))
      latest.current.onAdded(job.fieldId, id)
      setPending((current) => current.filter((item) => item.key !== key))
    } catch (failure) {
      patch(key, { status: 'failed', message: photoErrorText(failure), canRetry: canRetryPhoto(failure) })
      return
    }
    if (!job.replaces) return
    try {
      await removeSaved(job.fieldId, job.replaces)
    } catch {
      setError(job.fieldId, 'Đã có ảnh mới nhưng chưa xóa được ảnh cũ. Bấm Xóa ở ảnh cũ để thử lại.')
    }
  }, [patch, removeSaved, setError])

  const add = useCallback((fieldId, files, { replaces = null, full = false } = {}) => {
    const items = files.map((file) => {
      const job = { key: newKey(), fieldId, file, url: URL.createObjectURL(file), replaces, full }
      urls.current.add(job.url)
      jobs.current.set(job.key, job)
      return job
    })
    setPending((current) => [...current, ...items.map(({ key, url }) => ({ key, fieldId, url, status: 'waiting', message: '' }))])
    items.forEach(({ key }) => enqueue(() => send(key)))
  }, [enqueue, send])

  const retry = useCallback((key) => {
    patch(key, { status: 'waiting', message: '' })
    enqueue(() => send(key))
  }, [enqueue, patch, send])

  const dismiss = useCallback((key) => {
    jobs.current.delete(key)
    setPending((current) => current.filter((item) => item.key !== key))
  }, [])

  const remove = useCallback((fieldId, id) => {
    setRemoving((current) => [...current, id])
    setError(fieldId, '')
    enqueue(async () => {
      try {
        await removeSaved(fieldId, id)
      } catch (failure) {
        setError(fieldId, photoErrorText(failure))
      } finally {
        setRemoving((current) => current.filter((item) => item !== id))
      }
    })
  }, [enqueue, removeSaved, setError])

  return { pending, previews, removing, errors, setError, add, retry, dismiss, remove }
}

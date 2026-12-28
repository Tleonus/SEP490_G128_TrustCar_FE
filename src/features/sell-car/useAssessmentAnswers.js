import { useCallback, useState } from 'react'

const EMPTY = { answers: {}, opened: [], missing: [] }

/**
 * Câu trả lời đang nhập, các mục khách đã mở mà chưa điền, và các mục bị báo thiếu.
 * Sửa một ô thì bỏ cảnh báo ở đúng ô đó.
 */
export function useAssessmentAnswers() {
  const [form, setForm] = useState(EMPTY)

  const reset = useCallback((answers = {}) => setForm({ ...EMPTY, answers }), [])
  const change = useCallback((changes, clears = []) => setForm((current) => {
    const touched = new Set([...Object.keys(changes), ...clears])
    return { ...current, answers: { ...current.answers, ...changes }, missing: current.missing.filter((id) => !touched.has(id)) }
  }), [])
  const setOpened = useCallback((id, open) => setForm((current) => ({
    ...current,
    opened: open ? [...new Set([...current.opened, id])] : current.opened.filter((item) => item !== id),
  })), [])
  const setMissing = useCallback((missing) => setForm((current) => ({ ...current, missing })), [])
  const addPhoto = useCallback((fieldId, id) => setForm((current) => ({
    ...current, answers: { ...current.answers, [fieldId]: [...(current.answers[fieldId] ?? []), id] },
    missing: current.missing.filter((item) => item !== fieldId),
  })), [])
  const removePhoto = useCallback((fieldId, id) => setForm((current) => ({
    ...current, answers: { ...current.answers, [fieldId]: (current.answers[fieldId] ?? []).filter((item) => item !== id) },
  })), [])

  return { ...form, reset, change, setOpened, setMissing, addPhoto, removePhoto }
}

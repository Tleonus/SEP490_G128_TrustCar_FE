import { useCallback, useEffect, useRef, useState } from 'react'
import { answersToSave } from './assessmentRules'
import { forgetDraft, forgetOldBrowserData, readDraftId, rememberDraft } from './draftStorage'
import { liveValuationApi } from './liveValuationApi'
import { customerSellRequestApi } from './sellRequestApi'
import { errorCode } from './sellRequestRules'
import { useAssessmentAnswers } from './useAssessmentAnswers'

/** Mọi loại xe dùng chung một biểu mẫu; loại xe là câu hỏi đầu tiên trong đó. */
const FORM_KEY = 'GASOLINE'

async function withTemplate(record) {
  const templateKey = record?.templateKey || FORM_KEY
  if (record?.status !== 'SUBMITTED') return { record, templateKey, template: await liveValuationApi.getTemplate(templateKey) }
  const template = await liveValuationApi.getTemplate(templateKey).catch(() => null)
  return { record, templateKey, template: template?.revision === record.revision ? template : null }
}

async function openSaved(owner) {
  const id = readDraftId(owner)
  if (!id) return withTemplate(null)
  try {
    const record = await liveValuationApi.getAssessment(id)
    // Showroom đã nhận phiếu này; khách xem và sửa ở tab Hồ sơ đã gửi.
    return withTemplate(record.openRequest ? null : record)
  } catch (failure) {
    if (failure?.response?.status !== 404) throw failure
    return withTemplate(null)
  }
}

/** Bản sửa là một phiếu riêng, nên không lẫn với phiếu nháp khác của khách. */
async function openRevision(requestId) {
  const request = await customerSellRequestApi.get(requestId)
  const { assessmentId } = await customerSellRequestApi.openRevision(requestId, { version: request.version })
  return { ...await withTemplate(await liveValuationApi.getAssessment(assessmentId)), request }
}

function draftAnswers(record) {
  const restored = { ...record.answers }
  for (const { id, fieldId, phase } of record.evidence ?? []) {
    if (phase !== 'assessment') continue
    const ids = Array.isArray(restored[fieldId]) ? restored[fieldId] : []
    if (!ids.includes(id)) restored[fieldId] = [...ids, id]
  }
  return restored
}

const answersOf = (record) => (record?.status === 'DRAFT' ? draftAnswers(record) : record?.submission?.answers || record?.answers || {})
const submittedOf = (record) => (record?.status !== 'SUBMITTED' ? null
  : { assessment: record.submission?.assessment, submittedAt: record.submittedAt, revision: record.revision })

/**
 * Phiếu đang làm: tải, lưu nháp và nộp. `revisionOf` là mã hồ sơ khi khách sửa hồ sơ đã gửi.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F106
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F108
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F115
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F127
 */
export function useSellDraft({ owner, revisionOf = null }) {
  const [load, setLoad] = useState({ status: 'loading' })
  const [work, setWork] = useState({ templateKey: FORM_KEY, template: null, assessmentId: '', submitted: null, request: null, key: 0 })
  const [attempt, setAttempt] = useState(0)
  const form = useAssessmentAnswers()
  const { reset } = form
  const idRef = useRef('')

  const show = useCallback(({ record, templateKey, template, request = null }) => {
    idRef.current = record?.id ?? ''
    setWork((current) => ({
      templateKey, template, request, assessmentId: idRef.current, submitted: submittedOf(record), key: current.key + 1,
    }))
    reset(answersOf(record))
    if (!revisionOf) {
      if (record) rememberDraft(owner, record.id)
      else forgetDraft(owner)
    }
    setLoad({ status: 'ready' })
  }, [owner, reset, revisionOf])

  useEffect(() => {
    let active = true
    forgetOldBrowserData()
    const opening = revisionOf ? openRevision(revisionOf) : openSaved(owner)
    opening.then((workspace) => active && show(workspace), (failure) => active && setLoad({ status: 'error', failure }))
    return () => { active = false }
  }, [attempt, owner, revisionOf, show])

  const { templateKey, template, assessmentId, submitted } = work

  async function save() {
    const command = { revision: template.revision, answers: answersToSave(template.fields, form.answers) }
    if (idRef.current) {
      await liveValuationApi.updateAssessment(idRef.current, command)
      return idRef.current
    }
    const { id } = await liveValuationApi.createAssessment({ templateKey, ...command })
    idRef.current = id
    setWork((current) => ({ ...current, assessmentId: id }))
    rememberDraft(owner, id)
    return id
  }

  /** Lần nộp trước có thể đã xong nhưng mất phản hồi; khi đó đọc lại phiếu thay vì báo lỗi. */
  async function submit() {
    if (submitted) return assessmentId
    try {
      const result = await liveValuationApi.submitAssessment(await save(), template.revision)
      setWork((current) => ({ ...current, submitted: { assessment: result.assessment, submittedAt: result.submittedAt, revision: result.revision } }))
    } catch (failure) {
      if (errorCode(failure) !== 'ASSESSMENT_DRAFT_LOCKED') throw failure
      const record = await liveValuationApi.getAssessment(idRef.current)
      reset(answersOf(record))
      setWork((current) => ({ ...current, submitted: submittedOf(record) }))
    }
    return idRef.current
  }

  return {
    ...work, load, form, save, submit,
    /** Bản nháp phải có trước khi gửi ảnh đầu tiên. */
    ensureSaved: async () => idRef.current || save(),
    reload: () => { setLoad({ status: 'loading' }); setAttempt((current) => current + 1) },
    /** Mở một phiếu đã nộp, hoặc phiếu trống khi không có mã. */
    open: async (id) => show(await withTemplate(id ? await liveValuationApi.getAssessment(id) : null)),
    forget: () => { if (!revisionOf) forgetDraft(owner) },
  }
}

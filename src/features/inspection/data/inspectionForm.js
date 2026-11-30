import { ADMIN_PATHS } from '../../../router/paths.js'
import { INSPECTION_CHECKLIST, getChecklistByVersion } from '../constants/inspectionConstants.js'
import { buildDraftPatch, countGroupEvidence } from './draftState.js'
import { isInspectionFolderUrl } from '../api/cloudinaryUpload.js'
import { collectViolations, translateBackendViolations } from '../utils/inspectionValidation.js'

export const TEMPLATE_LABELS = { GASOLINE: 'Xe xăng', ELECTRIC: 'Xe điện' }
export const QUESTION_TYPES = { TEXT: 'Văn bản', NUMBER: 'Số', IMAGE: 'Ảnh', SINGLE_CHOICE: 'Chọn một đáp án' }
export const RESULT_LABELS = { PASS: 'Đạt', FAIL: 'Không đạt', NOT_CHECKABLE: 'Không kiểm tra được' }
export const isInspectionId = (value) => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value)
export const inspectionPath = (id) => ADMIN_PATHS.inspection + '/records/' + encodeURIComponent(id)
export const answerKey = (id) => 'answer:' + id

export function getRecordForm(record) {
  if (record?.template?.format === 'CRITERIA' || record?.status === 'DRAFT') return record.template
  return record?.checklistSnapshot
}

export function getRecordChecklist(record) {
  const form = getRecordForm(record)
  if (form?.format === 'CRITERIA') return form.groups
  if (!form) return getChecklistByVersion(record?.checklistVersion)
  return form.groups.map((group) => ({
    ...INSPECTION_CHECKLIST.find(({ key }) => key === group.key),
    ...group,
    items: [],
  }))
}

export function makeInspectionPatch(state, dirty) {
  const patch = buildDraftPatch(state, dirty)
  if (patch.groups) {
    patch.groups = patch.groups.map(({ groupKey, note, photos, odometerPhoto, minorDefects }) =>
      ({ groupKey, note, photos, odometerPhoto, minorDefects }))
  }
  const answers = [...dirty].filter((key) => key.startsWith('answer:')).map((key) => {
    const questionId = key.slice('answer:'.length)
    const value = state.answers[questionId]
    return { questionId, value: missing(value) ? null : value }
  })
  if (answers.length) patch.answers = answers
  return Object.keys(patch).length ? { ...patch, baseRevision: state.templateRevision } : null
}

function missing(value) {
  return value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length)
}

function validAnswer(question, value, inspectionId) {
  const config = question.config
  switch (question.type) {
    case 'TEXT': return typeof value === 'string' && value.length <= config.maxLength
    case 'NUMBER': return Number.isFinite(value) && (!config.integer || Number.isInteger(value)) &&
      (config.min == null || value >= config.min) && (config.max == null || value <= config.max)
    case 'IMAGE': return Array.isArray(value) && value.length >= Math.max(config.minCount, question.required ? 1 : 0) &&
      value.length <= config.maxCount && value.every((url) => isInspectionFolderUrl(url, inspectionId))
    case 'SINGLE_CHOICE': return config.options.some(({ id }) => id === value)
    default: return false
  }
}

export function collectFormViolations(state, checklist, car) {
  const violations = collectViolations({ state, checklist, car, inspectionId: state.inspectionId })
    .filter(({ code }) => !['CRITERIA_MISMATCH', 'GROUP_PHOTO_REQUIRED'].includes(code))
  const add = (groupKey, code, message, questionId) =>
    violations.push({ groupKey, code, message, questionId, level: 'error' })

  for (const definition of checklist) {
    const group = state.groups.find(({ groupKey }) => groupKey === definition.key)
    if (!group) continue
    const groupHasPhoto = countGroupEvidence({ ...group, minorDefects: [] }) > 0
    const formHasPhoto = definition.questions.some((question) =>
      question.type === 'IMAGE' && validAnswer(question, state.answers[question.id], state.inspectionId) &&
      state.answers[question.id].length > 0)
    if (!groupHasPhoto && !formHasPhoto) {
      add(definition.key, 'GROUP_PHOTO_REQUIRED', definition.label + ': cần ít nhất một ảnh bằng chứng.')
    }
    for (const question of definition.questions) {
      const value = state.answers[question.id]
      if (missing(value)) {
        if (question.required) add(definition.key, 'REQUIRED', 'Chưa trả lời: ' + question.label, question.id)
        continue
      }
      if (!validAnswer(question, value, state.inspectionId)) {
        add(definition.key, 'INVALID_ANSWER', 'Kiểm tra lại câu trả lời: ' + question.label, question.id)
        continue
      }
      if (question.type !== 'SINGLE_CHOICE') continue
      const result = question.config.options.find(({ id }) => id === value)?.result
      if (result === 'FAIL' || result === 'NOT_CHECKABLE') {
        if (!group.note?.trim()) {
          add(definition.key, 'REASON_REQUIRED', 'Ghi lý do cho câu: ' + question.label, question.id)
        }
        if (result === 'FAIL' && !groupHasPhoto && !formHasPhoto) {
          add(definition.key, 'FAIL_PHOTO_REQUIRED', 'Thêm ảnh bằng chứng cho câu: ' + question.label, question.id)
        }
      }
    }
  }
  return violations
}

export function formErrorDetails(details, checklist, submittedAnswers) {
  return translateBackendViolations(details, checklist).map((detail, index) => {
    const raw = details[index]
    const answerIndex = raw.field?.match(/^answers\.(\d+)(?:\.|$)/)
    const questionId = raw.questionId || (answerIndex && submittedAnswers[Number(answerIndex[1])]?.questionId)
    const group = questionId && checklist.find(({ questions }) => questions?.some(({ id }) => id === questionId))
    const question = group?.questions.find(({ id }) => id === questionId)
    return {
      ...detail,
      questionId,
      groupKey: group?.key || detail.groupKey,
      message: question ? 'Kiểm tra lại câu: ' + question.label + '. ' + detail.message : detail.message,
    }
  })
}

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getCurrentCertificate, getInspection, getInspectionTemplate, getInspectionVehicle, loadOrCreateInspectionDraft,
  requestDraftUploadSignature, saveInspectionDraft, submitInspection,
} from '../api/inspectionApi'
import { createSignatureCache, uploadEvidencePhoto, validateEvidenceFile } from '../api/cloudinaryUpload'
import { INSPECTABLE_CAR_STATUSES } from '../constants/inspectionConstants'
import { clearDraftCache, readDraftCache, writeDraftCache } from '../data/draftCache'
import { criteriaErrorFields, criteriaIssues, criteriaPatch, hydrateCriteria, isReinspectionCar, ODO_FIELD, resultField } from '../data/criteriaForm'
import { DIRTY, hydrateState } from '../data/draftState'
import {
  answerKey, collectFormViolations, formErrorDetails, getRecordChecklist, getRecordForm,
  isInspectionId, makeInspectionPatch, TEMPLATE_LABELS,
} from '../data/inspectionForm'
import { errorCodeOf, errorDetailsOf, inspectionErrorMessage } from '../utils/inspectionErrors'

function initializeDraft(record, permissions, restore = true) {
  if (!record) return null
  const checklist = getRecordChecklist(record)
  if (!checklist) return { record, state: null, dirty: new Set() }
  const state = record.template?.format === 'CRITERIA' ? hydrateCriteria(record) : {
    ...hydrateState(record, checklist),
    templateRevision: record.templateRevision ?? getRecordForm(record)?.revision,
    answers: Object.fromEntries((record.answers ?? []).map(({ questionId, value }) => [questionId, value])),
  }
  const cached = restore && permissions.write && record.status === 'DRAFT' && readDraftCache(record.carId)
  if (cached && cached.owner === permissions.actor && cached.inspectionId === record._id &&
    cached.state?.templateRevision === state.templateRevision && cached.serverUpdatedAt === record.updatedAt &&
    cached.dirty?.length) {
    return { record, state: cached.state, dirty: new Set(cached.dirty), restored: true }
  }
  return { record, state, dirty: new Set() }
}

export function useInspectionDraft({ carId, inspectionId, permissions }) {
  const [car, setCar] = useState(null)
  const [draft, setDraft] = useState(null)
  const [certificate, setCertificate] = useState({ loading: true })
  const [currentTemplate, setCurrentTemplate] = useState(null)
  const [templateError, setTemplateError] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [action, setAction] = useState(null)
  const [error, setError] = useState(null)
  const [serverIssues, setServerIssues] = useState([])
  const [uploading, setUploading] = useState(0)
  const inFlight = useRef(false)
  const uploadCount = useRef(0)
  const signature = useRef(null)

  async function readCertificate(id) {
    try {
      return { value: await getCurrentCertificate(id) }
    } catch (cause) {
      return { error: inspectionErrorMessage(cause, 'Không tải được chứng nhận hiện hành.') }
    }
  }

  useEffect(() => {
    let active = true
    async function load() {
      try {
        if (!isInspectionId(inspectionId ?? carId)) throw new Error('Mã hồ sơ không hợp lệ.')
        const requestedRecord = inspectionId ? await getInspection(inspectionId) : null
        if (inspectionId && !requestedRecord?._id) throw new Error('Không tìm thấy phiếu kiểm định.')
        const id = requestedRecord?.carId ?? carId
        const [vehicle, nextCertificate] = await Promise.all([
          getInspectionVehicle(id),
          readCertificate(id),
        ])
        const nextCar = vehicle?.car
        if (!nextCar) throw new Error('Không tìm thấy xe.')
        const openId = vehicle.openInspection?._id
        const record = requestedRecord ?? (openId ? await getInspection(openId) : null)
        if (openId && !record?._id) throw new Error('Không tìm thấy phiếu kiểm định đang mở.')
        if (active) {
          setCar(nextCar)
          setCertificate(nextCertificate)
          setDraft(initializeDraft(record, permissions))
          setLoadError(null)
        }
        if (!record && permissions.write && isReinspectionCar(nextCar)) {
          if (!Object.hasOwn(TEMPLATE_LABELS, nextCar.fuelType)) return
          try {
            const template = await getInspectionTemplate(nextCar.fuelType)
            if (active) setCurrentTemplate(template)
          } catch (cause) {
            if (active) setTemplateError(inspectionErrorMessage(cause, 'Không tải được mẫu kiểm định hiện hành.'))
          }
        }
      } catch (cause) {
        if (active) setLoadError(inspectionErrorMessage(cause, cause.response ? 'Không tải được hồ sơ kiểm định.' : cause.message))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [attempt, carId, inspectionId, permissions])

  const record = draft?.record
  const state = draft?.state
  const form = getRecordForm(record)
  const checklist = useMemo(() => getRecordChecklist(record), [record])
  const criteria = form?.format === 'CRITERIA'
  const reinspection = isReinspectionCar(car)
  const isDraft = record?.status === 'DRAFT' && Boolean(form && state?.templateRevision)
  const canEdit = isDraft && permissions.write
  const canSubmit = isDraft && permissions.submit
  const missingOpenInspection = car?.status === 'UNDER_INSPECTION' && !record
  const canStart = permissions.write && !record && !missingOpenInspection && isInspectionId(carId) &&
    car?.isActive !== false && (INSPECTABLE_CAR_STATUSES.includes(car?.status) || (reinspection && currentTemplate?.format === 'CRITERIA'))
  const violations = useMemo(
    () => {
      if (!isDraft) return []
      return criteria ? criteriaIssues(state, checklist, car?.mileage, draft.dirty) : collectFormViolations(state, checklist, car)
    },
    [car, checklist, criteria, draft, isDraft, state],
  )

  useEffect(() => {
    if (!canEdit || !draft?.dirty.size) return
    writeDraftCache(record.carId, {
      owner: permissions.actor, inspectionId: record._id, serverUpdatedAt: record.updatedAt,
      state: draft.state, dirty: [...draft.dirty],
    })
  }, [canEdit, draft, permissions.actor, record])

  function accept(nextRecord, allowRestore = false) {
    if (!nextRecord?._id) throw new Error('Máy chủ chưa trả về biên bản.')
    if (!allowRestore) clearDraftCache(nextRecord.carId)
    setDraft(initializeDraft(nextRecord, permissions, allowRestore))
  }

  function mutate(key, update) {
    if (!canEdit || inFlight.current) return
    setServerIssues([])
    setError(null)
    setDraft((current) => ({
      ...current,
      state: update(current.state),
      dirty: new Set([...current.dirty, key]),
    }))
  }

  function setOdo(odo) {
    mutate(ODO_FIELD, (current) => ({ ...current, odo }))
  }

  function changeResult(criterionId, update) {
    mutate(resultField(criterionId), (current) => {
      const previous = Object.hasOwn(current.results, criterionId) ? current.results[criterionId] : null
      const row = previous ?? { criterionId, outcome: null, note: '', evidenceImages: [] }
      return { ...current, results: { ...current.results, [criterionId]: { ...row, ...update(row) } } }
    })
  }

  function setAnswer(id, value) {
    mutate(answerKey(id), (current) => {
      const next = typeof value === 'function' ? value(current.answers[id]) : value
      return { ...current, answers: { ...current.answers, [id]: next ?? null } }
    })
  }

  function setVehicleField(key, value) {
    mutate(DIRTY.VEHICLE_INFO, (current) => ({
      ...current, vehicleInfo: { confirmed: { ...current.vehicleInfo.confirmed, [key]: value } },
    }))
  }

  function setOverviewPhoto(key, value) {
    mutate(DIRTY.OVERVIEW_PHOTOS, (current) => ({
      ...current, overviewPhotos: { ...current.overviewPhotos, [key]: value },
    }))
  }

  function changeGroup(key, update) {
    mutate(DIRTY.group(key), (current) => ({
      ...current, groups: current.groups.map((group) => group.groupKey === key ? update(group) : group),
    }))
  }

  async function uploadEvidence(file, { onProgress } = {}) {
    if (!canEdit || inFlight.current) throw new Error('Không thể thêm ảnh cho biên bản này.')
    if (signature.current?.id !== record._id) {
      signature.current = { id: record._id, cache: createSignatureCache(() => requestDraftUploadSignature(record._id)) }
    }
    const { cache } = signature.current
    uploadCount.current += 1
    setUploading(uploadCount.current)
    try {
      const credentials = await cache.get()
      const validation = validateEvidenceFile(file, credentials.allowedFormats)
      if (validation) throw new Error(validation)
      return (await uploadEvidencePhoto(file, credentials, { onProgress })).url
    } catch (cause) {
      cache.invalidate()
      throw cause.response && cause.response.config?.url?.endsWith('/upload-signature')
        ? new Error(inspectionErrorMessage(cause), { cause }) : cause
    } finally {
      uploadCount.current -= 1
      setUploading(uploadCount.current)
    }
  }

  async function run(name, work) {
    if (inFlight.current || uploadCount.current) return false
    inFlight.current = true
    setAction(name)
    setError(null)
    setServerIssues([])
    try {
      return (await work()) ?? true
    } catch (failure) {
      const cause = failure.patch ? failure.cause : failure
      const code = errorCodeOf(cause)
      setError({ code, message: inspectionErrorMessage(cause, cause.response ? undefined : cause.message) })
      const details = errorDetailsOf(cause)
      if (cause?.response?.status === 403) permissions.retry()
      setServerIssues(criteria
        ? criteriaErrorFields(details, checklist, failure.patch?.results ?? [])
        : formErrorDetails(details, checklist ?? [], failure.patch?.answers ?? record?.answers ?? []))
      return false
    } finally {
      inFlight.current = false
      setAction(null)
    }
  }

  async function persist() {
    const patch = criteria ? criteriaPatch(state, draft.dirty) : makeInspectionPatch(state, draft.dirty)
    if (!patch) return record
    try {
      const saved = await saveInspectionDraft(record._id, patch)
      accept(saved)
      return saved
    } catch (cause) {
      throw Object.assign(new Error('Chưa lưu được biên bản.', { cause }), { patch })
    }
  }

  return {
    car, record, checklist, state, form, loading, loadError, canStart, canEdit, canSubmit,
    criteria, reinspection, certificate, templateError, currentTemplate, missingOpenInspection,
    saveBlocked: criteria && violations.some(({ blocksSave }) => blocksSave),
    violations, serverIssues, error, action, uploading, restored: draft?.restored,
    isDirty: Boolean(draft?.dirty.size),
    retry: () => { setLoading(true); setLoadError(null); setAttempt((count) => count + 1) },
    setAnswer, setVehicleField, setOverviewPhoto, changeGroup, setOdo, changeResult, uploadEvidence,
    start: (onOpen) => canStart && run('start', async () => {
      const { record: nextRecord } = await loadOrCreateInspectionDraft(carId)
      onOpen(nextRecord._id)
    }),
    save: () => canEdit && !violations.some(({ blocksSave }) => blocksSave) && run('save', persist),
    submit: () => canSubmit && !violations.length && run('submit', async () => {
      const saved = await persist()
      const verdict = await submitInspection(saved._id, saved.templateRevision ?? state.templateRevision)
      const next = verdict?.inspectionRecord ?? (verdict?.status === 'PENDING_APPROVAL' ? verdict : null)
      accept(next)
      if (verdict.car) setCar(verdict.car)
      setCertificate(await readCertificate(next.carId))
      return { status: next.status, result: next.result, car: verdict.car }
    }),
    refreshCertificate: () => run('certificate', async () => setCertificate(await readCertificate(record?.carId ?? carId))),
    reload: () => run('reload', async () => {
      if (!record) {
        setLoading(true)
        setLoadError(null)
        setCurrentTemplate(null)
        setTemplateError(null)
        setAttempt((count) => count + 1)
        return
      }
      const next = await getInspection(record._id)
      const vehicle = await getInspectionVehicle(next.carId)
      if (vehicle?.car) setCar(vehicle.car)
      if (criteria && next.status === 'DRAFT' && next.template?.format === 'CRITERIA' && draft.dirty.size) {
        const latest = initializeDraft(next, permissions, false)
        const compatible = new Set([ODO_FIELD, ...next.template.groups.map(({ key }) => resultField(key))])
        const edits = new Set([...draft.dirty].filter((field) => compatible.has(field)))
        if (edits.has(ODO_FIELD)) latest.state.odo = state.odo
        for (const { key } of next.template.groups) {
          if (edits.has(resultField(key))) {
            latest.state.results = { ...latest.state.results, [key]: state.results[key] }
          }
        }
        latest.dirty = edits
        latest.restored = edits.size > 0
        setDraft(latest)
        if (edits.size !== draft.dirty.size) {
          setError({ message: 'Mẫu mới đã bỏ một số tiêu chí đang sửa. Hãy rà lại các tiêu chí còn lại.' })
        }
      } else {
        accept(next)
      }
      setCertificate(await readCertificate(next.carId))
    }),
  }
}

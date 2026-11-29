import { describe, expect, it } from 'vitest'
import { INSPECTION_CHECKLIST } from '../constants/inspectionConstants'
import { DIRTY, hydrateState } from './draftState'
import { answerKey, collectFormViolations, formErrorDetails, getRecordChecklist, getRecordForm, makeInspectionPatch } from './inspectionForm'

const id = '111111111111111111111111'
const photo = 'https://res.cloudinary.com/fixture/image/upload/v1/trustcar/inspections/' + id + '/photo.jpg'
const group = INSPECTION_CHECKLIST[0]
const camera = { id: 'photo', label: 'Ảnh kỹ thuật', required: true, type: 'IMAGE', config: { minCount: 0, maxCount: 2 } }
const score = { id: 'score', label: 'Kiểm tra khung', required: true, type: 'SINGLE_CHOICE',
  config: { options: [{ id: 'pass', result: 'PASS' }, { id: 'fail', result: 'FAIL' }] } }
const form = { revision: 7, groups: [{ key: group.key, label: group.label, questions: [camera, score] }] }
const snapshot = { ...form, revision: 5 }

describe('KAN-52 inspection form integration', () => {
  it('uses the current draft form and the frozen snapshot after submission', () => {
    expect(getRecordForm({ status: 'DRAFT', template: form, checklistSnapshot: snapshot })).toBe(form)
    expect(getRecordForm({ status: 'PENDING_APPROVAL', template: form, checklistSnapshot: snapshot })).toBe(snapshot)
    expect(getRecordForm({ status: 'SUBMITTED', checklistSnapshot: snapshot })).toBe(snapshot)
    expect(getRecordChecklist({ status: 'SUBMITTED', checklistVersion: '1.0' })[0].items.length).toBeGreaterThan(0)
  })

  it('keeps answer ids, sends the revision, and clears omitted optional input correctly', () => {
    const checklist = getRecordChecklist({ status: 'DRAFT', template: form })
    const state = {
      ...hydrateState({ _id: id, status: 'DRAFT' }, checklist),
      templateRevision: 7, answers: { photo: [], score: 'pass', untouched: 'keep' },
    }
    expect(makeInspectionPatch(state, new Set([answerKey('photo'), answerKey('score'), DIRTY.group(group.key)]))).toEqual({
      baseRevision: 7,
      answers: [{ questionId: 'photo', value: null }, { questionId: 'score', value: 'pass' }],
      groups: [{ groupKey: group.key, note: '', photos: [], minorDefects: [], odometerPhoto: null }],
    })
    expect(makeInspectionPatch(state, new Set())).toBeNull()
  })

  it('counts a valid question photo as evidence and still requires a note for a failed answer', () => {
    const checklist = getRecordChecklist({ status: 'DRAFT', template: form })
    const state = {
      ...hydrateState({
        _id: id,
        status: 'DRAFT',
        vehicleInfo: { confirmed: { make: 'Toyota', model: 'Corolla', variant: 'V', color: 'Trắng', year: 2024, mileage: 12000 } },
        overviewPhotos: { FRONT: photo, REAR: photo, LEFT: photo, RIGHT: photo },
      }, checklist),
      answers: { photo: [photo], score: 'fail' },
    }
    const violations = collectFormViolations(state, checklist, { mileage: 10000 })
    expect(violations.map(({ code }) => code)).toEqual(['REASON_REQUIRED'])
    expect(collectFormViolations({ ...state, answers: { ...state.answers, photo: [] } }, checklist, { mileage: 10000 })
      .map(({ code }) => code)).toEqual(['GROUP_PHOTO_REQUIRED', 'REQUIRED', 'REASON_REQUIRED', 'FAIL_PHOTO_REQUIRED'])
  })

  it('maps an answer validation error to its form group using the PATCH payload order', () => {
    const details = [{ field: 'answers.0.value', message: 'Câu trả lời không phù hợp với cấu hình.' }]
    const checklist = getRecordChecklist({ status: 'DRAFT', template: form })
    expect(formErrorDetails(details, checklist, [{ questionId: 'score' }])[0])
      .toMatchObject({ groupKey: group.key, questionId: 'score' })
  })
})

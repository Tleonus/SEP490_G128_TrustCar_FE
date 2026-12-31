import { describe, expect, test } from 'vitest'
import { GROUP } from './assessmentRules'
import { canSkip, fieldsOfStep, firstOpenStep, missingOfStep, STEP, stepIndexOf, STEPS } from './wizardSteps'

const car = (id, required = false) => ({ id, type: 'TEXT', required, group: GROUP.VEHICLE })
const photo = (id, required = true, extra = {}) => ({ id, type: 'IMAGE', required, config: { maxCount: 2 }, ...extra })
const note = (about) => ({ id: `note_${about}`, type: 'TEXT', required: false, group: GROUP.PHOTO, part: 'note', about })
const other = (part, id) => ({ id, type: part === 'photos' ? 'IMAGE' : 'TEXT', required: false, group: GROUP.PHOTO_OTHER, slot: 1, part })
const fields = [
  car('vehicle_type', true), car('make', true), car('vehicle_seats'),
  { id: 'note_condition_1', type: 'TEXT', required: false, group: GROUP.SELF, part: 'note' },
  photo('photo_front'), note('photo_front'), photo('photo_cabin'), photo('photo_new_rule'), photo('photo_tires', false), note('photo_tires'),
  other('name', 'photo_other_1_name'), other('photos', 'photo_other_1'), { ...other('note', 'note_photo_other_1'), about: 'photo_other_1' },
]
const car1 = { vehicle_type: 'GASOLINE', make: 'KIA' }
const photos = { photo_front: ['1'], photo_cabin: ['2'], photo_new_rule: ['3'] }
const idsOf = (step) => fieldsOfStep(step, fields, car1).map(({ id }) => id)
const at = (id) => STEPS.findIndex((step) => step.id === id)

describe('bảy bước gửi hồ sơ', () => {
  test('mỗi trường nằm đúng một bước, ghi chú đi cùng ảnh', () => {
    expect(STEPS).toHaveLength(7)
    expect(idsOf(STEP.VEHICLE)).toEqual(['vehicle_type', 'make'])
    expect(idsOf(STEP.DETAILS)).toEqual(['vehicle_seats'])
    expect(idsOf(STEP.OPINION)).toEqual(['note_condition_1'])
    expect(idsOf(STEP.OUTSIDE)).toEqual(['photo_front', 'note_photo_front'])
    expect(idsOf(STEP.INSIDE)).toEqual(['photo_cabin', 'photo_new_rule'])
    expect(idsOf(STEP.EXTRA)).toEqual(['photo_tires', 'note_photo_tires', 'photo_other_1_name', 'photo_other_1', 'note_photo_other_1'])
    expect(STEPS.flatMap(({ id }) => idsOf(id))).toHaveLength(fields.length)
  })

  test('chỉ báo thiếu của bước đang mở', () => {
    expect(missingOfStep(STEP.VEHICLE, fields, { vehicle_type: 'GASOLINE' }, [])).toEqual(['make'])
    expect(missingOfStep(STEP.DETAILS, fields, {}, [])).toEqual([])
    expect(missingOfStep(STEP.EXTRA, fields, { photo_other_1: ['9'] }, [])).toEqual(['photo_other_1_name'])
  })

  test('mở lại ở bước đầu tiên còn thiếu, đủ thì tới bước gửi', () => {
    expect(firstOpenStep(fields, {})).toBe(0)
    expect(firstOpenStep(fields, car1)).toBe(at(STEP.OUTSIDE))
    expect(firstOpenStep(fields, { ...car1, photo_front: ['1'] })).toBe(at(STEP.INSIDE))
    expect(firstOpenStep(fields, { ...car1, ...photos })).toBe(at(STEP.SEND))
    expect(firstOpenStep(fields, { ...car1, ...photos, photo_other_1: ['9'] })).toBe(at(STEP.EXTRA))
  })

  test('lỗi của một trường đưa về đúng bước', () => {
    expect(stepIndexOf('photo_cabin', fields, car1)).toBe(at(STEP.INSIDE))
    expect(stepIndexOf('unknown', fields, car1)).toBe(-1)
  })

  test('chỉ bỏ qua được bước tự chọn khi chưa nhập gì', () => {
    const skip = (id, answers = car1, opened = []) => canSkip(at(id), fields, answers, opened)
    expect([STEP.VEHICLE, STEP.OUTSIDE, STEP.SEND].map((id) => skip(id))).toEqual([false, false, false])
    expect([STEP.DETAILS, STEP.OPINION, STEP.EXTRA].map((id) => skip(id))).toEqual([true, true, true])
    expect(skip(STEP.DETAILS, { ...car1, vehicle_seats: '5' })).toBe(false)
    expect(skip(STEP.OPINION, car1, ['note_condition_1'])).toBe(false)
    expect(skip(STEP.EXTRA, car1, ['photo_other_1_name'])).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import {
  answersLostByType, answersToSave, clearedPlace, criteriaOf, freePlace, groupAnswers, GROUP, isOpen, matchOption, missingIds,
  missingText, photoNoteOf, placesOf, rejectedIds, stockChange, stockOptions, yearOptions, vehicleGroups, visibleFields,
} from './assessmentRules'

const choice = (id, label, extra) => ({ id, label, type: 'SINGLE_CHOICE', required: false, config: { options: [{ id: 'pass', label: 'Tốt' }, { id: 'fail', label: 'Có vấn đề' }] }, ...extra })
const text = (id, label, extra) => ({ id, label, type: 'TEXT', required: false, config: { maxLength: 80 }, ...extra })
const car = { group: GROUP.VEHICLE }
const fields = [
  { id: 'vehicle_type', label: 'Loại xe', type: 'SINGLE_CHOICE', required: true, config: { options: [{ id: 'GASOLINE', label: 'Xăng' }, { id: 'ELECTRIC', label: 'Điện' }] }, ...car },
  text('make', 'Hãng xe', { required: true, ...car }), text('model', 'Dòng xe', { required: true, ...car }), text('variant', 'Phiên bản', car),
  { id: 'year', label: 'Năm', type: 'NUMBER', required: true, config: {}, ...car },
  text('note_condition_1', 'Khung gầm', { group: GROUP.SELF, part: 'note', about: 'condition_1', guidance: 'Xem gầm xe' }),
  text('note_condition_1_body', 'Thân vỏ', { group: GROUP.SELF, part: 'note', about: 'condition_1' }),
  choice('vehicle_transmission', 'Hộp số', { required: true, appliesTo: ['GASOLINE'], ...car }),
  { id: 'vehicle_range_km', label: 'Quãng đường', type: 'NUMBER', required: false, appliesTo: ['ELECTRIC'], config: { unit: 'km' }, ...car },
  ...[1, 2].flatMap((slot) => [
    text(`other_criterion_${slot}_name`, 'Tên', { group: GROUP.SELF_OTHER, slot, part: 'name' }),
    text(`other_criterion_${slot}_note`, 'Ý kiến', { group: GROUP.SELF_OTHER, slot, part: 'note' }),
  ]),
  { id: 'photo_front', label: 'Đầu xe', type: 'IMAGE', required: true, config: { minCount: 1, maxCount: 2 } },
  text('photo_other_1_name', 'Tên', { group: GROUP.PHOTO_OTHER, slot: 1, part: 'name' }),
  { id: 'photo_other_1', label: 'Ảnh khác', type: 'IMAGE', required: false, config: { maxCount: 2 }, group: GROUP.PHOTO_OTHER, slot: 1, part: 'photos' },
]
const full = { vehicle_type: 'GASOLINE', make: 'KIA', model: 'Seltos', year: 2021, vehicle_transmission: 'pass', photo_front: ['p1'] }
const ids = (list) => list.map(({ id }) => id)

describe('trường theo loại xe', () => {
  it('chỉ hiện trường riêng sau khi chọn loại', () => {
    expect(ids(visibleFields(fields, {}))).not.toContain('vehicle_transmission')
    expect(ids(visibleFields(fields, { vehicle_type: 'ELECTRIC' }))).toContain('vehicle_range_km')
    const { main, more } = vehicleGroups(fields, { vehicle_type: 'GASOLINE' })
    expect(ids(main)).toEqual(['make', 'model', 'variant', 'year', 'vehicle_transmission'])
    expect(ids(more)).toEqual([])
    expect(ids(vehicleGroups(fields, { vehicle_type: 'ELECTRIC' }).more)).toEqual(['vehicle_range_km'])
  })

  it('đổi loại thì xóa mọi thông tin xe, giữ tự đánh giá và ảnh', () => {
    const answers = { ...full, variant: ' ', note_condition_1: 'Ổn' }
    expect(answersLostByType(fields, answers, 'ELECTRIC')).toEqual(['make', 'model', 'year', 'vehicle_transmission'])
    expect(answersLostByType(fields, answers, 'GASOLINE')).toEqual([])
    expect(answersLostByType(fields, { ...answers, vehicle_type: null }, 'ELECTRIC')).toEqual([])
  })

  it('năm đi từ năm nay lùi về, không vượt giới hạn của phiếu', () => {
    expect(yearOptions({ min: 2023, max: 2027 }, 2026)).toEqual([2026, 2025, 2024, 2023])
    expect(yearOptions({ min: 2023, max: 2024 }, 2026)).toEqual([2024, 2023])
    expect(yearOptions({}, 2026)).toHaveLength(47)
  })
})

describe('chọn xe từ kho', () => {
  const stock = [
    { make: 'KIA', model: 'Seltos', variant: '1.4 Luxury', year: 2021, vehicleType: 'GASOLINE' },
    { make: 'KIA', model: 'Seltos', variant: null, year: 2022, vehicleType: 'GASOLINE' },
    { make: 'Kia ', model: 'Morning', variant: null, year: 2019, vehicleType: null },
    { make: 'VINFAST', model: 'VF 8', variant: 'Plus', year: 2023, vehicleType: 'ELECTRIC' },
  ]
  const at = (answers) => stockOptions(stock, { vehicle_type: 'GASOLINE', ...answers })

  it('lọc dần theo loại, hãng, dòng, phiên bản', () => {
    expect(at({}).make).toEqual(['KIA'])
    expect(at({}).model).toEqual([])
    expect(at({ make: 'kia' }).model).toEqual(['Seltos', 'Morning'])
    expect(at({ make: 'KIA', model: 'Seltos' }).variant).toEqual(['1.4 Luxury'])
    expect(stockOptions(stock, { vehicle_type: 'ELECTRIC' }).make).toEqual(['Kia', 'VINFAST'])
  })

  it('dùng cách viết có sẵn khi khách nhập trùng', () => {
    expect(matchOption(['KIA', 'MAZDA'], ' mazda ')).toBe('MAZDA')
    expect(matchOption([2021], '2021')).toBe(2021)
    expect(matchOption(['KIA'], 'Peugeot')).toBeUndefined()
    expect(matchOption(['KIA'], '')).toBeUndefined()
  })

  it('đổi hãng thì bỏ dòng, phiên bản đã chọn từ kho nhưng giữ năm và giá trị tự nhập', () => {
    const chosen = { vehicle_type: 'GASOLINE', make: 'KIA', model: 'Seltos', variant: '1.4 Luxury', year: 2021 }
    expect(stockChange(stock, chosen, 'make', 'Peugeot')).toEqual({ make: 'Peugeot', model: null, variant: null })
    expect(stockChange(stock, { ...chosen, model: '3008', variant: 'GT', year: 2018 }, 'make', 'Peugeot')).toEqual({ make: 'Peugeot' })
  })
})

describe('tiêu chí và mục khác', () => {
  const [first, second] = criteriaOf(fields)
  const others = placesOf(fields, GROUP.SELF_OTHER)

  it('mở tiêu chí đã chọn hoặc đã có nội dung', () => {
    expect(first).toMatchObject({ label: 'Khung gầm', guidance: 'Xem gầm xe', note: { id: 'note_condition_1' } })
    expect(isOpen(first, {}, ['note_condition_1'])).toBe(true)
    expect(isOpen(second, { note_condition_1_body: 'Đã sơn' }, [])).toBe(true)
    expect(isOpen(second, { note_condition_1_body: null }, [])).toBe(false)
  })

  it('dùng lại chỗ trống và hết chỗ thì không thêm được', () => {
    expect(freePlace(others, { other_criterion_1_name: 'Lốp' }, []).id).toBe('other_criterion_2_name')
    expect(freePlace(others, { other_criterion_2_note: 'x' }, []).id).toBe('other_criterion_1_name')
    expect(freePlace(others, { other_criterion_1_name: 'Lốp' }, ['other_criterion_2_name'])).toBeUndefined()
    expect(clearedPlace(others[0])).toEqual({ other_criterion_1_name: null, other_criterion_1_note: null })
  })

  it('không bắt buộc chọn mục nào, nhưng đã chọn thì phải ghi ý kiến', () => {
    expect(missingIds(fields, full, [])).toEqual([])
    expect(missingIds(fields, full, ['note_condition_1', 'note_condition_1_body'])).toEqual(['note_condition_1', 'note_condition_1_body'])
    expect(missingIds(fields, { ...full, note_condition_1: 'Chưa va chạm' }, ['note_condition_1'])).toEqual([])
  })

  it('chỉ đúng chỗ thiếu của mục khác và phiếu nháp cũ', () => {
    expect(missingIds(fields, { ...full, other_criterion_1_note: 'Mùi lạ', photo_other_1: ['p2'] }, ['other_criterion_2_name']))
      .toEqual(['other_criterion_1_name', 'other_criterion_2_name', 'other_criterion_2_note', 'photo_other_1_name'])
    expect(missingIds(fields, { ...full, photo_other_1_name: 'Mâm' }, [])).toEqual(['photo_other_1'])
    expect(missingIds(fields, { make: 'KIA', model: 'Seltos', year: 2021, photo_front: ['p1'] }, [])).toEqual(['vehicle_type'])
    expect(missingIds(fields, { ...full, vehicle_type: 'ELECTRIC', vehicle_transmission: null }, [])).toEqual([])
  })

  it('nói rõ cần làm gì ở từng loại mục', () => {
    expect(missingText(first.note)).toBe('Ghi ý kiến của bạn cho mục này.')
    expect(missingText(others[0].name)).toBe('Nhập tên cho mục này.')
    expect(missingText(fields[0])).toBe('Vui lòng hoàn tất mục này.')
  })
})

describe('lưu và xem lại', () => {
  it('bỏ trường lạ, coi khoảng trắng là trống và giữ lệnh xóa', () => {
    expect(answersToSave(fields, { make: ' KIA ', model: '  ', year: 2021, old: 'x', condition_1: 'pass', note_condition_1: null, photo_front: [], photo_other_1: ['p2'] }))
      .toEqual({ make: 'KIA', model: null, year: 2021, note_condition_1: null, photo_front: null, photo_other_1: ['p2'] })
  })

  it('ghi chú ảnh đi cùng ảnh, xóa hết ảnh thì bỏ ghi chú', () => {
    const note = text('note_photo_front', 'Ghi chú ảnh', { group: GROUP.PHOTO, part: 'note', about: 'photo_front' })
    const all = [...fields, note]
    expect(photoNoteOf(all, 'photo_front')).toBe(note)
    expect(photoNoteOf(all, 'photo_other_1')).toBeUndefined()
    expect(answersToSave(all, { photo_front: ['p1'], note_photo_front: ' Xước ' }).note_photo_front).toBe('Xước')
    expect(answersToSave(all, { photo_front: [], note_photo_front: 'Xước' }).note_photo_front).toBeNull()
    expect(groupAnswers(all, { photo_front: ['p1'], note_photo_front: 'Xước' }).photos[0].note).toBe('Xước')
    expect(missingIds(all, { ...full, note_photo_front: null }, [])).toEqual([])
  })

  it('đọc tên trường lỗi từ backend', () => {
    const failure = (code, errors) => ({ response: { data: { code, errors } } })
    expect(rejectedIds(failure('VALIDATION_ERROR', [{ field: 'answers.make' }, { field: 'photo_other_1_name' }, { field: 'x' }]), fields))
      .toEqual(['make', 'photo_other_1_name'])
    expect(rejectedIds(failure('ASSESSMENT_PHOTOS_REQUIRED', [{ field: 'photo_front' }]), fields)).toEqual([])
    expect(rejectedIds(new Error('mạng'), fields)).toEqual([])
  })

  it('nhóm câu trả lời và dùng tên khách đặt', () => {
    const view = groupAnswers(fields, { ...full, note_condition_1: 'Móp', other_criterion_2_name: 'Lốp',
      other_criterion_2_note: 'Mòn', photo_other_1_name: 'Mâm trước', photo_other_1: ['p2'] })
    expect(view.vehicle[0]).toEqual({ id: 'vehicle_type', label: 'Loại xe', value: 'Xăng', unit: null })
    expect(view.criteria).toEqual([
      { id: 'note_condition_1', label: 'Khung gầm', result: null, note: 'Móp', assessed: true },
      { id: 'note_condition_1_body', label: 'Thân vỏ', result: null, note: null, assessed: false },
    ])
    expect(view.otherCriteria).toEqual([{ id: 'other_criterion_2_name', label: 'Lốp', result: null, note: 'Mòn' }])
    expect(view.photos).toEqual([{ id: 'photo_front', label: 'Đầu xe', photoIds: ['p1'], note: null }, { id: 'photo_other_1', label: 'Mâm trước', photoIds: ['p2'], note: null }])
  })
})

import { describe, expect, it } from 'vitest'
import { criteriaErrorFields, criteriaIssues, criteriaPatch, hydrateCriteria, resultField } from './criteriaForm'
import { getRecordChecklist } from './inspectionForm'
import { copyCriteria, proposalDraftIssues } from './templateProposal'

const groups = [
  { key: 'G1_BODY', label: 'Thân vỏ', required: true },
  { key: 'G6_BRAKES', label: 'Phanh', required: true },
  { key: 'G7_OPTIONAL', label: 'Lốp dự phòng', required: false },
]
const inspectionId = '0123456789abcdef01234567'
const image = 'https://res.cloudinary.com/trustcar/image/upload/v1/trustcar/inspections/' + inspectionId + '/proof.jpg'
const brakeResult = { criterionId: 'G6_BRAKES', outcome: 'NOT_CHECKABLE', note: 'Thiếu thiết bị đo', evidenceImages: [image] }
const record = {
  _id: inspectionId, status: 'PENDING_APPROVAL', template: { format: 'CRITERIA', groups },
  templateRevision: 2, odo: 41000,
  results: [{ criterionId: 'G1_BODY', outcome: 'PASS' }, brakeResult],
}

describe('Phiếu tiêu chí CPO', () => {
  it('đọc nhóm theo thứ tự của phiếu và giữ đầy đủ dữ liệu của đúng dòng được sửa', () => {
    expect(getRecordChecklist(record)).toEqual(groups)
    const state = hydrateCriteria(record)
    expect(criteriaPatch(state, new Set([resultField('G6_BRAKES')]))).toEqual({
      baseRevision: 2,
      results: [brakeResult],
    })
  })

  it('cho nộp tiêu chí bắt buộc không đạt hoặc không thể kiểm tra và bỏ trống tiêu chí tùy chọn', () => {
    const state = hydrateCriteria(record)
    state.results.G1_BODY.outcome = 'FAIL'
    const dirty = new Set([resultField('G6_BRAKES')])
    expect(criteriaIssues(state, groups, 40000, dirty)).toEqual([])
    expect(criteriaIssues(state, groups, 42000, dirty)).toEqual([expect.objectContaining({ field: 'odo', blocksSave: false })])
    delete state.results.G6_BRAKES
    expect(criteriaIssues(state, groups, 40000, new Set())).toEqual([expect.objectContaining({ field: 'results.G6_BRAKES' })])
  })

  it('ghép lỗi validation theo vị trí trong payload và theo mã tiêu chí', () => {
    expect(criteriaErrorFields([
      { field: 'results.0.evidenceImages.0' },
      { field: 'results.G1_BODY', code: 'REQUIRED' },
    ], groups, [brakeResult])).toEqual([
      expect.objectContaining({ field: 'results.G6_BRAKES' }),
      expect.objectContaining({ field: 'results.G1_BODY' }),
    ])
  })

  it('giữ mã tiêu chí khi chuyển mẫu cũ và kiểm tra mã trùng, nhãn rỗng và mục bắt buộc', () => {
    const draft = copyCriteria({ groups: [{ ...groups[0], required: undefined, questions: [] }] })
    expect(draft).toEqual([groups[0]])
    expect(proposalDraftIssues([
      { ...groups[0], required: false },
      { ...groups[0], key: ' G1_BODY ', label: ' ', required: false },
    ])).toEqual({ rows: [{ key: null, label: null }, { key: expect.any(String), label: expect.any(String) }], required: true })
  })
})

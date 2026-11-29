import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../services/api'
import { getInspectionVehicle, listInspectionQueueCars, loadOrCreateInspectionDraft, submitInspection } from './inspectionApi'

vi.mock('../../../services/api', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))

const carId = '507f1f77bcf86cd799439011'
const inspectionId = '507f1f77bcf86cd799439012'

beforeEach(() => vi.resetAllMocks())

describe('API kiểm định showroom', () => {
  it('lấy trạng thái phiếu mở và phân trang từ API kiểm định', async () => {
    const openInspection = { _id: inspectionId, status: 'PENDING_APPROVAL' }
    const row = { _id: carId, inspectionStatus: 'PENDING_APPROVAL', openInspection }
    const meta = { page: 2, total: 25 }
    api.get.mockResolvedValueOnce({ data: { data: [row], meta } })
    const params = { status: 'PENDING_APPROVAL', page: 2, limit: 20 }
    expect(await listInspectionQueueCars(params)).toEqual({ items: [row], meta })
    expect(api.get).toHaveBeenCalledWith('/inspections/queue', { params })

    const vehicle = { car: { _id: carId }, openInspection }
    api.get.mockResolvedValueOnce({ data: { data: vehicle } })
    expect(await getInspectionVehicle(carId)).toEqual(vehicle)
    expect(api.get).toHaveBeenLastCalledWith('/inspections/cars/' + carId)
  })

  it('nộp phiên bản đã lưu và nhận kết quả chốt cùng xe', async () => {
    const verdict = { car: { _id: carId, status: 'AVAILABLE' },
      inspectionRecord: { _id: inspectionId, status: 'SUBMITTED', result: 'PASSED' } }
    api.post.mockResolvedValueOnce({ data: { data: verdict } })
    expect(await submitInspection(inspectionId, 3)).toEqual(verdict)
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/inspections/' + inspectionId + '/submit', { baseRevision: 3 })
  })

  it('mở phiếu hiện có nếu một tab khác vừa tạo phiếu cho xe', async () => {
    api.post.mockRejectedValueOnce({ response: { status: 409, data: {
      code: 'INSPECTION_DRAFT_EXISTS', errors: [{ field: 'inspectionId', message: inspectionId }],
    } } })
    const record = { _id: inspectionId, status: 'DRAFT' }
    api.get.mockResolvedValueOnce({ data: { data: record } })
    expect(await loadOrCreateInspectionDraft(carId)).toEqual({ record, created: false })
    expect(api.get).toHaveBeenCalledExactlyOnceWith('/inspections/' + inspectionId)
  })
})

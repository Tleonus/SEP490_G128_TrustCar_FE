import { beforeEach, expect, it, vi } from 'vitest'
import { getPublicInspectionReport, getStaffCertificate, listStaffCertificates } from '../api/cpoCertificateApi'
import { buildVerificationUrl } from '../utils/qrTargetUrl'
import { getCertificateDetail, listCertificates } from './cpoCertificateRepository'

vi.mock('../api/cpoCertificateApi', () => ({
  getPublicInspectionReport: vi.fn(), getStaffCertificate: vi.fn(), listStaffCertificates: vi.fn(),
}))

const car = { _id: '507f1f77bcf86cd799439011', cpoCertificateId: 'CPO-20261127-TEST', status: 'AVAILABLE', isActive: true }
const verificationPath = '/verify/abcdef0123456789abcdef01'
const current = { car, templateRevision: 3, inspectionId: '507f1f77bcf86cd799439012', verificationPath }

beforeEach(() => vi.resetAllMocks())

it('đọc chứng nhận theo trang của API CPO và giữ khả năng xác minh QR', async () => {
  listStaffCertificates.mockResolvedValueOnce({ items: [{ ...car, hasVerificationQr: true }], totalPages: 2 })
    .mockResolvedValueOnce({ items: [], totalPages: 2 })
  const [item] = await listCertificates('CPO-20261127')
  expect(item).toMatchObject({ certificateId: car.cpoCertificateId, hasVerificationQr: true })
  expect(listStaffCertificates.mock.calls).toEqual([
    [{ search: 'CPO-20261127', page: 1, limit: 100 }],
    [{ search: 'CPO-20261127', page: 2, limit: 100 }],
  ])
})

it('hiển thị đúng phiên bản đã cấp và tránh ghép báo cáo của mã vừa đổi', async () => {
  getStaffCertificate.mockResolvedValueOnce(current)
  getPublicInspectionReport.mockResolvedValueOnce({ certificateId: 'CPO-20261127-NEW' })
  const detail = await getCertificateDetail(car._id)
  expect(detail.current.templateRevision).toBe(3)
  expect(detail.report).toBeNull()
  expect(buildVerificationUrl({ baseUrl: 'https://example.com/', verificationPath })).toBe('https://example.com' + verificationPath)
  expect(buildVerificationUrl({ baseUrl: 'https://example.com/', verificationPath: '//another.example/verify/123' })).toBeNull()
})

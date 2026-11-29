import { getPublicInspectionReport, getStaffCertificate, listStaffCertificates } from '../api/cpoCertificateApi'
import { toCertificateListItem } from './mapManagedCarToCertificate'

const REPORTABLE_STATUSES = ['APPROVED_CPO', 'AVAILABLE']

/** Liệt kê các chứng nhận khớp từ khóa cho bộ lọc và sắp xếp của giao diện. */
export async function listCertificates(search) {
  const certificates = new Map()
  let totalPages = 1
  // API lọc từ khóa. Duyệt các trang chứng nhận để giữ bộ lọc ngày cấp/trạng thái đang có.
  for (let page = 1; page <= totalPages; page += 1) {
    const result = await listStaffCertificates({ search: search || undefined, page, limit: 100 })
    totalPages = result.totalPages
    for (const item of result.items) {
      certificates.set(item._id, {
        ...toCertificateListItem(item),
        hasVerificationQr: item.hasVerificationQr === true,
      })
    }
  }
  return [...certificates.values()]
}

export async function getCertificateVerification(carId) {
  const current = await getStaffCertificate(carId)
  const car = current?.car
  if (!car?.cpoCertificateId) throw Object.assign(new Error('Certificate not found'), { response: { status: 404 } })
  return { summary: { ...toCertificateListItem(car), isActive: car.isActive }, current }
}

/** Đọc báo cáo công khai khi trạng thái xe cho phép. */
export async function getCertificateDetail(carId) {
  const { summary, current } = await getCertificateVerification(carId)
  let report = null
  if (summary.isActive !== false && REPORTABLE_STATUSES.includes(summary.carStatus)) {
    report = await getPublicInspectionReport(carId).catch((error) => {
      if (error?.response?.status === 404) return null
      throw error
    })
    // Lượt tái kiểm định có thể cấp mã mới giữa hai yêu cầu.
    if (report?.certificateId !== summary.certificateId) report = null
  }
  return { summary, report, current }
}

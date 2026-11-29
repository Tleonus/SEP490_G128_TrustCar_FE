import api from '../../../services/api'

export async function listStaffCertificates(params) {
  const { data } = await api.get('/inspections/certificates', { params })
  return { items: data?.data ?? [], totalPages: data?.meta?.totalPages ?? 0 }
}

export async function getStaffCertificate(carId) {
  const { data } = await api.get(`/inspections/certificates/${encodeURIComponent(carId)}`)
  return data?.data
}

/**
 * Báo cáo kiểm định công khai (đã lọc allow-list ở BE).
 * @param {string} carId  ObjectId hoặc mã xe.
 * @returns {Promise<import('../constants/cpoCertificateConstants').PublicInspectionReport>}
 */
export async function getPublicInspectionReport(carId) {
  const { data } = await api.get(`/public/cars/${encodeURIComponent(carId)}/inspection-report`)
  return data?.data
}

export async function getPublicCertificatePdf(carId) {
  const { data } = await api.get(`/public/cars/${encodeURIComponent(carId)}/cpo-certificate.pdf`, { responseType: 'blob' })
  return data
}

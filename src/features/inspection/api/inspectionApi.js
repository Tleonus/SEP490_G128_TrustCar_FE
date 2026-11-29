import api from '../../../services/api'
import { INSPECTION_ERROR_CODE } from '../constants/inspectionConstants'
import { errorCodeOf } from '../utils/inspectionErrors'

export async function listInspectionQueueCars(params) {
  const { data } = await api.get('/inspections/queue', { params })
  return { items: data?.data ?? [], meta: data?.meta ?? null }
}

export async function getInspectionVehicle(carId) {
  const { data } = await api.get(`/inspections/cars/${encodeURIComponent(carId)}`)
  return data?.data ?? null
}

export async function getCurrentCertificate(carId) {
  try {
    const { data } = await api.get(`/inspections/cars/${encodeURIComponent(carId)}/current-certificate`)
    return data?.data ?? null
  } catch (error) {
    if (errorCodeOf(error) === 'CPO_CERTIFICATE_NOT_FOUND') return null
    throw error
  }
}

/** POST /inspections/cars/:carId/draft — tạo biên bản nháp mới cho xe. */
export async function createInspectionDraft(carId) {
  const { data } = await api.post(`/inspections/cars/${encodeURIComponent(carId)}/draft`, {})
  return data?.data ?? null
}

/** GET /inspections/:id — đọc biên bản theo id. */
export async function getInspection(inspectionId) {
  const { data } = await api.get(`/inspections/${encodeURIComponent(inspectionId)}`)
  return data?.data ?? null
}

/**
 * PATCH /inspections/:id — lưu từng phần biên bản.
 * BE thay thế TRỌN VẸN mỗi section được gửi: vehicleInfo.confirmed, overviewPhotos, từng group.
 * Section không gửi tới thì giữ nguyên. Trường lạ (status, result, notes…) bị BE loại bỏ.
 * @param {string} inspectionId
 * @param {{ vehicleInfo?: object, overviewPhotos?: object, groups?: object[] }} patch
 */
export async function saveInspectionDraft(inspectionId, patch) {
  const { data } = await api.patch(`/inspections/${encodeURIComponent(inspectionId)}`, patch)
  return data?.data ?? null
}

/**
 * Trả xe và biên bản đã chốt. Nếu phiếu đạt, xe đã được đăng bán.
 */
export async function submitInspection(inspectionId, baseRevision) {
  const { data } = await api.post(`/inspections/${encodeURIComponent(inspectionId)}/submit`, { baseRevision })
  return data?.data ?? null
}

export async function publishLegacyCpoCar(carId) {
  const { data } = await api.put(`/inspections/cars/${encodeURIComponent(carId)}/approve-sale`)
  return data?.data
}

export { getInspectionFormTemplate as getInspectionTemplate } from './inspectionTemplateApi'

/** POST /inspections/:id/upload-signature — chữ ký upload ảnh cho biên bản đang mở. */
export async function requestDraftUploadSignature(inspectionId) {
  const { data } = await api.post(`/inspections/${encodeURIComponent(inspectionId)}/upload-signature`)
  return data?.data ?? null
}

/**
 * POST /inspections/cars/:id/inspect — kiểm định nhanh 5 boolean.
 * Màn hình KAN-55 dùng luồng checklist (draft → PATCH → submit); hàm này được giữ để
 * tái sử dụng khi cần chấm nhanh, đúng theo API BE đang có.
 */
export async function quickInspectCar(carId, { criteria, odo, notes = '', evidenceImages = [] }) {
  const { data } = await api.post(`/inspections/cars/${encodeURIComponent(carId)}/inspect`, {
    criteria,
    odo,
    notes,
    evidenceImages,
  })
  return data?.data ?? null
}

// ── Xử lý lỗi ───────────────────────────────────────────────────────────────

/**
 * BE báo "xe đã có biên bản nháp" bằng lỗi 409 INSPECTION_DRAFT_EXISTS và đặt id của
 * biên bản đó vào errors[0].message (xem inspectionShared.draftExistsError).
 * Dùng ID trả về khi một tab khác vừa mở phiếu cho cùng xe.
 */
export function extractOpenInspectionId(error) {
  if (![INSPECTION_ERROR_CODE.DRAFT_EXISTS, 'INSPECTION_PENDING_APPROVAL'].includes(errorCodeOf(error))) return null
  const details = error?.response?.data?.errors
  const entry = Array.isArray(details)
    ? details.find((detail) => detail?.field === 'inspectionId')
    : null
  const id = entry?.message || entry?.inspectionId || null
  return id && /^[0-9a-fA-F]{24}$/.test(String(id)) ? String(id) : null
}

/**
 * "Tạo hoặc tải Inspection Draft": thử tạo mới; nếu xe đã có nháp thì lấy id từ lỗi 409
 * rồi đọc biên bản đó lên. Không tạo bản ghi trùng.
 * @returns {Promise<{ record: object, created: boolean }>}
 */
export async function loadOrCreateInspectionDraft(carId) {
  try {
    const record = await createInspectionDraft(carId)
    if (!record) throw new Error('Backend không trả về biên bản nháp.')
    return { record, created: true }
  } catch (error) {
    const existingId = extractOpenInspectionId(error)
    if (!existingId) throw error
    const record = await getInspection(existingId)
    if (!record) throw error
    return { record, created: false }
  }
}

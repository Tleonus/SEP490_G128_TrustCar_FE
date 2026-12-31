import api from '../../services/api'
import { cachedPhoto } from './photoCache'

const root = '/customer/vehicle-assessments'

function data(response) {
  return response.data?.data ?? response.data
}

export const liveValuationApi = {
  async getTemplate(templateKey) {
    return data(await api.get(`${root}/templates/${encodeURIComponent(templateKey)}`))
  },
  /** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F77 */
  async listVehicleOptions({ signal } = {}) {
    return data(await api.get(`${root}/vehicle-options`, { signal })).items
  },
  async createAssessment(command) {
    return data(await api.post(root, command))
  },
  async getAssessment(id) {
    return data(await api.get(`${root}/${encodeURIComponent(id)}`))
  },
  async listAssessments(cursor) {
    return data(await api.get(root, { params: cursor ? { cursor } : {} }))
  },
  async updateAssessment(id, command) {
    return data(await api.patch(`${root}/${encodeURIComponent(id)}`, command))
  },
  async uploadEvidence(id, fieldId, file) {
    const body = new FormData()
    body.append('fieldId', fieldId)
    body.append('file', file)
    return data(await api.post(`${root}/${encodeURIComponent(id)}/evidence`, body, { timeout: 60000 }))
  },
  /** `size` là 'thumb' hoặc 'view'; bỏ trống để lấy ảnh gốc. */
  readEvidence(id, evidenceId, { signal, size } = {}) {
    const path = `${root}/${encodeURIComponent(id)}/evidence/${encodeURIComponent(evidenceId)}`
    return cachedPhoto(`${path}#${size ?? ''}`, async () => (
      await api.get(path, { params: { size }, responseType: 'blob', signal })
    ).data)
  },
  async removeEvidence(id, evidenceId) {
    return data(await api.delete(`${root}/${encodeURIComponent(id)}/evidence/${encodeURIComponent(evidenceId)}`))
  },
  async submitAssessment(id, revision) {
    return data(await api.post(`${root}/${encodeURIComponent(id)}/submit`, { revision }))
  },
  async getValuationForm(id) {
    return data(await api.get(`${root}/${encodeURIComponent(id)}/valuation-form`))
  },
  async estimate(id, attemptId, answers, priceType) {
    const command = { attemptId, answers, ...(priceType ? { priceType } : {}) }
    return data(await api.post(`${root}/${encodeURIComponent(id)}/valuations`, command, { timeout: 45000 }))
  },
}

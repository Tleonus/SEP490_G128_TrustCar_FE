import api from '../../services/api'

/** Contract `sell-requests` 1.0.0. Envelope backend: { success, message, data, meta? }. */
const CUSTOMER_ROOT = '/customer/sell-requests'
const STAFF_ROOT = '/staff/sell-requests'

const itemPath = (root, id, action) => [root, encodeURIComponent(id), action].filter(Boolean).join('/')
const dataOf = ({ data }) => data?.data
const pageOf = ({ data }) => ({ items: data?.data ?? [], meta: data?.meta ?? null })

export const customerSellRequestApi = {
  submit: async (command) => dataOf(await api.post(CUSTOMER_ROOT, command)),
  list: async ({ page, signal }) => pageOf(await api.get(CUSTOMER_ROOT, { params: { page }, signal })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(CUSTOMER_ROOT, id), { signal })),
  accept: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'accept'), command)),
  reschedule: async (id, command) => dataOf(await api.patch(itemPath(CUSTOMER_ROOT, id, 'visit'), command)),
  withdraw: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'withdraw'), command)),
  /** Giờ mở cửa thật của showroom, dùng để chọn ngày mang xe đến. */
  businessHours: async ({ signal } = {}) => dataOf(await api.get('/public/base-settings', { signal }))?.businessHours,
}

export const staffSellRequestApi = {
  list: async ({ page, status, mine, signal }) => pageOf(await api.get(STAFF_ROOT, {
    params: { page, ...(status ? { status } : {}), ...(mine ? { mine: true } : {}) }, signal,
  })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(STAFF_ROOT, id), { signal })),
  readEvidence: async (id, evidenceId, { signal } = {}) => (
    await api.get(itemPath(STAFF_ROOT, id, `evidence/${encodeURIComponent(evidenceId)}`), { responseType: 'blob', signal })
  ).data,
  claim: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'claim'), command)),
  reassign: async (id, command) => dataOf(await api.patch(itemPath(STAFF_ROOT, id, 'assignee'), command)),
  saveReview: async (id, command) => dataOf(await api.put(itemPath(STAFF_ROOT, id, 'review'), command)),
  quote: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'quote'), command)),
  reject: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'reject'), command)),
}

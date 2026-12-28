import api from '../../services/api'

/** Contract `sell-requests` 1.3.0. Envelope backend: { success, message, data, meta? }. */
const CUSTOMER_ROOT = '/customer/sell-requests'
const STAFF_ROOT = '/staff/sell-requests'

const itemPath = (root, id, action) => [root, encodeURIComponent(id), action].filter(Boolean).join('/')
const dataOf = ({ data }) => data?.data
const imageOf = async (root, id, path, { signal } = {}) => (
  await api.get(itemPath(root, id, path), { responseType: 'blob', signal })
).data
const photoPath = (photoId) => ['inspection/photos', photoId && encodeURIComponent(photoId)].filter(Boolean).join('/')
const pageOf = ({ data }) => ({ items: data?.data ?? [], meta: data?.meta ?? null })

export const customerSellRequestApi = {
  submit: async (command) => dataOf(await api.post(CUSTOMER_ROOT, command)),
  list: async ({ page, signal }) => pageOf(await api.get(CUSTOMER_ROOT, { params: { page }, signal })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(CUSTOMER_ROOT, id), { signal })),
  accept: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'accept'), command)),
  reschedule: async (id, command) => dataOf(await api.patch(itemPath(CUSTOMER_ROOT, id, 'visit'), command)),
  withdraw: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'withdraw'), command)),
  /** Khách trả lời đề nghị mua: SELL, CONSIGN hoặc DECLINE. */
  decide: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'decision'), command)),
  readInspectionPhoto: (id, photoId, options) => imageOf(CUSTOMER_ROOT, id, photoPath(photoId), options),
  /** Giờ mở cửa thật của showroom, dùng để chọn ngày mang xe đến. */
  businessHours: async ({ signal } = {}) => dataOf(await api.get('/public/base-settings', { signal }))?.businessHours,
}

export const staffSellRequestApi = {
  list: async ({ page, status, mine, contractMine, visitDate, signal }) => pageOf(await api.get(STAFF_ROOT, {
    params: { page, ...(status ? { status } : {}), ...(mine ? { mine: true } : {}), ...(contractMine ? { contractMine: true } : {}),
      ...(visitDate ? { visitDate } : {}) }, signal,
  })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(STAFF_ROOT, id), { signal })),
  readEvidence: (id, evidenceId, options) => imageOf(STAFF_ROOT, id, `evidence/${encodeURIComponent(evidenceId)}`, options),
  claim: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'claim'), command)),
  reassign: async (id, command) => dataOf(await api.patch(itemPath(STAFF_ROOT, id, 'assignee'), command)),
  saveReview: async (id, command) => dataOf(await api.put(itemPath(STAFF_ROOT, id, 'review'), command)),
  quote: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'quote'), command)),
  reject: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'reject'), command)),
  recordArrival: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'arrival'), command)),
  saveInspection: async (id, command) => dataOf(await api.put(itemPath(STAFF_ROOT, id, 'inspection'), command)),
  async addInspectionPhoto(id, { version, itemId, file }) {
    const body = new FormData()
    body.append('version', version)
    body.append('itemId', itemId)
    body.append('file', file)
    return dataOf(await api.post(itemPath(STAFF_ROOT, id, photoPath()), body, { timeout: 60000 }))
  },
  removeInspectionPhoto: async (id, photoId, { version }) => (
    dataOf(await api.delete(itemPath(STAFF_ROOT, id, photoPath(photoId)), { params: { version } }))
  ),
  readInspectionPhoto: (id, photoId, options) => imageOf(STAFF_ROOT, id, photoPath(photoId), options),
  offer: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'offer'), command)),
  returnCar: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'return'), command)),
  sendPurchase: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'purchase-review'), command)),
  approvePurchase: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'purchase-approval'), command)),
  rejectPurchase: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'purchase-rejection'), command)),
}

const pagePath = (pageId) => ['contract/pages', pageId && encodeURIComponent(pageId)].filter(Boolean).join('/')
const contractPost = (action) => async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, action), command))

/** Hợp đồng ký gửi và ghi nhận tiền. Mỗi thao tác trả về cả hồ sơ ở bản mới nhất. */
export const contractApi = {
  claim: contractPost('contract/claim'),
  reassign: async (id, command) => dataOf(await api.patch(itemPath(STAFF_ROOT, id, 'contract/assignee'), command)),
  save: async (id, command) => dataOf(await api.put(itemPath(STAFF_ROOT, id, 'contract'), command)),
  submit: contractPost('contract/submit'),
  approve: contractPost('contract/approval'),
  reject: contractPost('contract/rejection'),
  reopen: contractPost('contract/reopen'),
  stop: contractPost('contract/stop'),
  sign: contractPost('contract/signature'),
  recordPayment: contractPost('payment'),
  voidPayment: contractPost('payment/void'),
  readPrint: async (id) => dataOf(await api.get(itemPath(STAFF_ROOT, id, 'contract/print'))),
  async addPage(id, { version, file }) {
    const body = new FormData()
    body.append('version', version)
    body.append('file', file)
    return dataOf(await api.post(itemPath(STAFF_ROOT, id, pagePath()), body, { timeout: 60000 }))
  },
  removePage: async (id, pageId, { version }) => dataOf(await api.delete(itemPath(STAFF_ROOT, id, pagePath(pageId)), { params: { version } })),
  readPage: (id, pageId, options) => imageOf(STAFF_ROOT, id, pagePath(pageId), options),
}

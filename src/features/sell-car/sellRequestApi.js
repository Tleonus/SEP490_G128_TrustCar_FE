import api from '../../services/api'
import { PAGE_ITEM } from './handoverRules'
import { cachedPhoto } from './photoCache'

/** Contract `sell-requests` 2.1.0. Envelope backend: { success, message, data, meta? }. */
const CUSTOMER_ROOT = '/customer/sell-requests'
const STAFF_ROOT = '/staff/sell-requests'

export const itemPath = (root, id, action) => [root, encodeURIComponent(id), action].filter(Boolean).join('/')
export const dataOf = ({ data }) => data?.data
/** `size` là 'thumb' hoặc 'view'; bỏ trống để lấy ảnh gốc. */
export const imageOf = (root, id, path, { signal, size } = {}) => {
  const url = itemPath(root, id, path)
  return cachedPhoto(`${url}#${size ?? ''}`, async () => (
    await api.get(url, { params: { size }, responseType: 'blob', signal })
  ).data)
}
const photoPath = (photoId) => ['inspection/photos', photoId && encodeURIComponent(photoId)].filter(Boolean).join('/')
const handoverPath = (list, fileId) => ['handover', list, fileId && encodeURIComponent(fileId)].filter(Boolean).join('/')
const slipPath = (slipId) => ['decision/slips', slipId && encodeURIComponent(slipId)].filter(Boolean).join('/')
export const pageOf = ({ data }) => ({ items: data?.data ?? [], meta: data?.meta ?? null })

export const customerSellRequestApi = {
  submit: async (command) => dataOf(await api.post(CUSTOMER_ROOT, command)),
  list: async ({ page, signal }) => pageOf(await api.get(CUSTOMER_ROOT, { params: { page }, signal })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(CUSTOMER_ROOT, id), { signal })),
  /** Bản sao phiếu để sửa khi showroom chưa tiếp nhận; `restart` lấy lại đúng nội dung đã gửi. */
  openRevision: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'revision'), command)),
  edit: async (id, command) => dataOf(await api.put(itemPath(CUSTOMER_ROOT, id), command)),
  reappraise: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'reappraisal'), command)),
  accept: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'accept'), command)),
  reschedule: async (id, command) => dataOf(await api.patch(itemPath(CUSTOMER_ROOT, id, 'visit'), command)),
  withdraw: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'withdraw'), command)),
  /** Khách trả lời đề nghị mua: SELL, CONSIGN hoặc DECLINE. */
  decide: async (id, command) => dataOf(await api.post(itemPath(CUSTOMER_ROOT, id, 'decision'), command)),
  readInspectionPhoto: (id, photoId, options) => imageOf(CUSTOMER_ROOT, id, photoPath(photoId), options),
  readHandoverPhoto: (id, photoId, options) => imageOf(CUSTOMER_ROOT, id, handoverPath('photos', photoId), options),
  readDecisionSlip: (id, slipId, options) => imageOf(CUSTOMER_ROOT, id, slipPath(slipId), options),
  /** Giờ mở cửa thật của showroom, dùng để chọn ngày mang xe đến. */
  businessHours: async ({ signal } = {}) => dataOf(await api.get('/public/base-settings', { signal }))?.businessHours,
}

/** Tên và địa chỉ showroom để in trên phiếu. Thiếu cũng in được. */
export const readShowroom = async () => dataOf(await api.get('/public/base-settings').catch(() => null) ?? {})?.contact ?? null

export const staffSellRequestApi = {
  list: async ({ page, status, mine, contractMine, handoverMine, visitDate, signal }) => pageOf(await api.get(STAFF_ROOT, {
    params: { page, ...(status ? { status } : {}), ...(mine ? { mine: true } : {}), ...(contractMine ? { contractMine: true } : {}),
      ...(handoverMine ? { handoverMine: true } : {}), ...(visitDate ? { visitDate } : {}) }, signal,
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
  delayInspection: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'inspection/delay'), command)),
  offer: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'offer'), command)),
  returnCar: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'return'), command)),
  sendPurchase: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'purchase-review'), command)),
  approvePurchase: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'purchase-approval'), command)),
  rejectPurchase: async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, 'purchase-rejection'), command)),
}

const pagePath = (pageId) => ['contract/pages', pageId && encodeURIComponent(pageId)].filter(Boolean).join('/')
const staffPost = (action) => async (id, command) => dataOf(await api.post(itemPath(STAFF_ROOT, id, action), command))

/** Câu trả lời khách ký trên phiếu tại showroom. */
export const decisionApi = {
  record: staffPost('decision'),
  cancel: staffPost('decision/cancel'),
  async addSlip(id, { version, file }) {
    const body = new FormData()
    body.append('version', version)
    body.append('file', file)
    return dataOf(await api.post(itemPath(STAFF_ROOT, id, slipPath()), body, { timeout: 60000 }))
  },
  removeSlip: async (id, slipId, { version }) => dataOf(await api.delete(itemPath(STAFF_ROOT, id, slipPath(slipId)), { data: { version } })),
  readSlip: (id, slipId, options) => imageOf(STAFF_ROOT, id, slipPath(slipId), options),
}

/** Hợp đồng ký gửi và ghi nhận tiền. Mỗi thao tác trả về cả hồ sơ ở bản mới nhất. */
export const contractApi = {
  claim: staffPost('contract/claim'),
  reassign: async (id, command) => dataOf(await api.patch(itemPath(STAFF_ROOT, id, 'contract/assignee'), command)),
  save: async (id, command) => dataOf(await api.put(itemPath(STAFF_ROOT, id, 'contract'), command)),
  submit: staffPost('contract/submit'),
  approve: staffPost('contract/approval'),
  reject: staffPost('contract/rejection'),
  reopen: staffPost('contract/reopen'),
  stop: staffPost('contract/stop'),
  sign: staffPost('contract/signature'),
  recordPayment: staffPost('payment'),
  voidPayment: staffPost('payment/void'),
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

/** Ảnh trang đã ký dùng chung hàng đợi gửi với ảnh xe, nên đi qua cùng một cặp add, remove. */
const handoverList = (itemId) => (itemId === PAGE_ITEM.id ? 'pages' : 'photos')

/** Nhận xe ký gửi. Nhân viên giao nhận nhận lại hồ sơ rút gọn, không có giá và tiền. */
export const handoverApi = {
  claim: staffPost('handover/claim'),
  reassign: async (id, command) => dataOf(await api.patch(itemPath(STAFF_ROOT, id, 'handover/assignee'), command)),
  save: async (id, command) => dataOf(await api.put(itemPath(STAFF_ROOT, id, 'handover'), command)),
  submit: staffPost('handover/submit'),
  approve: staffPost('handover/approval'),
  reject: staffPost('handover/rejection'),
  readPrint: async (id) => dataOf(await api.get(itemPath(STAFF_ROOT, id, 'handover/print'))),
  async addFile(id, { version, itemId, file }) {
    const list = handoverList(itemId)
    const body = new FormData()
    body.append('version', version)
    if (list === 'photos') body.append('itemId', itemId)
    body.append('file', file)
    return dataOf(await api.post(itemPath(STAFF_ROOT, id, handoverPath(list)), body, { timeout: 60000 }))
  },
  removeFile: async (id, fileId, { version, itemId }) => (
    dataOf(await api.delete(itemPath(STAFF_ROOT, id, handoverPath(handoverList(itemId), fileId)), { params: { version } }))
  ),
  readPhoto: (id, photoId, options) => imageOf(STAFF_ROOT, id, handoverPath('photos', photoId), options),
  readPage: (id, pageId, options) => imageOf(STAFF_ROOT, id, handoverPath('pages', pageId), options),
}

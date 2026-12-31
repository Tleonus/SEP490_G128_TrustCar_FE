import api from '../../services/api'
import { cachedPhoto } from '../sell-car/photoCache'

/** Contract `purchase-requests` 1.0.0. Envelope backend: { success, message, data, meta? }. */
const CUSTOMER_ROOT = '/customer/purchase-requests'
const STAFF_ROOT = '/staff/purchase-requests'

const itemPath = (root, id, action) => [root, encodeURIComponent(id), action].filter(Boolean).join('/')
const dataOf = ({ data }) => data?.data
const pageOf = ({ data }) => ({ items: data?.data ?? [], meta: data?.meta ?? null })
const post = (root, action) => async (id, command) => dataOf(await api.post(itemPath(root, id, action), command))

export const customerPurchaseApi = {
  submit: async (command) => dataOf(await api.post(CUSTOMER_ROOT, command)),
  list: async ({ page, signal }) => pageOf(await api.get(CUSTOMER_ROOT, { params: { page }, signal })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(CUSTOMER_ROOT, id), { signal })),
  startDeposit: post(CUSTOMER_ROOT, 'deposit'),
  skipDeposit: post(CUSTOMER_ROOT, 'no-deposit'),
  cancel: post(CUSTOMER_ROOT, 'cancel'),
}

export const staffPurchaseApi = {
  create: async (command) => dataOf(await api.post(STAFF_ROOT, command)),
  list: async ({ page, status, mine, signal }) => pageOf(await api.get(STAFF_ROOT, {
    params: { page, status: status || undefined, mine: mine || undefined }, signal,
  })),
  get: async (id, { signal } = {}) => dataOf(await api.get(itemPath(STAFF_ROOT, id), { signal })),
  confirm: post(STAFF_ROOT, 'confirm'),
  cancel: post(STAFF_ROOT, 'cancel'),
  startDeposit: post(STAFF_ROOT, 'deposit'),
  reassign: async (id, command) => dataOf(await api.patch(itemPath(STAFF_ROOT, id, 'assignee'), command)),
  async addPolicySlip(id, { version, policyVersion, file }) {
    const body = new FormData()
    body.append('version', version)
    body.append('policyVersion', policyVersion)
    body.append('file', file)
    return dataOf(await api.post(itemPath(STAFF_ROOT, id, 'policy-slips'), body, { timeout: 60000 }))
  },
  /** `size` là 'thumb' hoặc 'view'; bỏ trống để lấy ảnh gốc. */
  readPolicySlip(id, slipId, { signal, size } = {}) {
    const url = itemPath(STAFF_ROOT, id, `policy-slips/${encodeURIComponent(slipId)}`)
    return cachedPhoto(`${url}#${size ?? ''}`, async () => (
      await api.get(url, { params: { size }, responseType: 'blob', signal })
    ).data)
  },
}

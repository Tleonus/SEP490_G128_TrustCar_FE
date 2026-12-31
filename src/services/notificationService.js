import api from './api'

const ROOT = '/customer/sell-requests/notifications'
const dataOf = ({ data }) => data?.data ?? { items: [], unreadCount: 0 }

/** Thông báo cho khách về hồ sơ bán xe. */
export const notificationService = {
  list: async ({ signal } = {}) => dataOf(await api.get(ROOT, { signal })),
  /** `until` là thời điểm của thông báo mới nhất khách đang thấy; cái đến sau vẫn là chưa đọc. */
  markRead: async (until) => dataOf(await api.post(`${ROOT}/read`, { until })),
}

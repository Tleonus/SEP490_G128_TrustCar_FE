import { liveValuationApi } from './liveValuationApi'
import { useLoad } from './useLoad'

const NO_ITEMS = []

/** Xe đang bán của showroom, dùng làm danh sách chọn trong phiếu. */
export function useVehicleOptions() {
  const { loading, data, error, reload } = useLoad(liveValuationApi.listVehicleOptions)
  return { items: data ?? NO_ITEMS, loading: loading && !data, failed: Boolean(error), reload }
}

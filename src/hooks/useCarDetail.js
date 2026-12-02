import { useEffect, useState } from 'react'
import { getCarByStockCode, getSimilarCars } from '../services/carService'

export function useCarDetail(stockCode) {
  const [car, setCar] = useState(null)
  const [similarCars, setSimilarCars] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // 404: xe không còn công khai (đã bán, đang được đặt cọc giữ chỗ, đang kiểm định...) — thử lại cũng vô ích.
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let active = true
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true)
    setError(null)
    setNotFound(false)

    getCarByStockCode(stockCode)
      .then((data) => {
        if (!active) return
        setCar(data)
        return getSimilarCars(data?.make, data?._id || data?.vehicleCode)
      })
      .then((similar) => {
        if (!active || !similar) return
        setSimilarCars(similar.items || [])
      })
      .catch((err) => {
        if (!active) return
        const missing = err.status === 404 || err.response?.status === 404
        setNotFound(missing)
        setError(missing ? 'Không tìm thấy thông tin xe này.' : 'Không thể tải thông tin xe. Vui lòng thử lại.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [stockCode])

  return { car, similarCars, loading, error, notFound }
}

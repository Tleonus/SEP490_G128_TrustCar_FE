import { useState } from 'react'
import { Button } from 'antd'
import { PrinterOutlined } from '@ant-design/icons'
import { needsFreshCopy } from './sellRequestRules'

/**
 * Lấy bản mới nhất ngay trước khi in, để không in phiên bản cũ đang nằm trên màn hình.
 * `children(data, done)` là nội dung in.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F49
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F62
 */
export default function PrintButton({ label, read, disabled, onConflict, onFailure, children }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)

  async function print() {
    setLoading(true)
    onFailure(null)
    try {
      setData(await read())
    } catch (failure) {
      if (needsFreshCopy(failure)) onConflict()
      else onFailure(failure)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button icon={<PrinterOutlined />} loading={loading} disabled={disabled} onClick={print}>{label}</Button>
      {data && children(data, () => setData(null))}
    </>
  )
}

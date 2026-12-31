import { useEffect, useState } from 'react'

const REFRESH_MS = 30000

/** Giờ hiện tại (mili giây), tự cập nhật để nút và câu chữ theo giờ không bị cũ khi trang mở lâu. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), REFRESH_MS)
    return () => clearInterval(timer)
  }, [])
  return now
}

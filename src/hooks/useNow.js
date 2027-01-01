import { useEffect, useState } from 'react'

/** Giờ hiện tại (mili giây), tự cập nhật để nút và câu chữ theo giờ không bị cũ khi trang mở lâu. */
export function useNow(stepMs = 30000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), stepMs)
    return () => clearInterval(timer)
  }, [stepMs])
  return now
}

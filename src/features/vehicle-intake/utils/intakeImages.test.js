import { describe, expect, test, vi } from 'vitest'
import { uploadIntakeImages } from './intakeImages'

const photos = (count, primary) => Array.from({ length: count }, (_, i) => ({ file: `f${i}`, isPrimary: i === primary }))

describe('gửi ảnh khi nhập xe', () => {
  test('ảnh gắn sao đi đầu, các ảnh khác giữ thứ tự', async () => {
    const upload = vi.fn(async () => [])
    expect(await uploadIntakeImages('car', photos(3, 2), upload)).toEqual({ remaining: [], error: null })
    expect(upload.mock.calls).toEqual([['car', ['f2', 'f0', 'f1'], { setFirstAsPrimary: true }]])
  })

  test('chia lượt 10 ảnh và chỉ giữ lại phần chưa gửi được', async () => {
    const lost = new Error('mạng')
    const upload = vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce(lost)
    const { remaining, error } = await uploadIntakeImages('car', photos(12, 0), upload)
    expect(upload.mock.calls.map(([, files]) => files.length)).toEqual([10, 2])
    expect(remaining.map(({ file }) => file)).toEqual(['f10', 'f11'])
    expect(error).toBe(lost)
  })

  test('không chọn ảnh thì không gọi API', async () => {
    const upload = vi.fn()
    await uploadIntakeImages('car', [], upload)
    expect(upload).not.toHaveBeenCalled()
  })
})

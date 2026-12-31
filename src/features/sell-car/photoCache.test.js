import { expect, test, vi } from 'vitest'
import { cachedPhoto } from './photoCache'

const an = { _id: 'an' }
const binh = { _id: 'binh' }

test('mở lại ảnh thì không tải lần nữa, đổi tài khoản thì bỏ hết ảnh cũ', async () => {
  const download = vi.fn(async () => 'ảnh')
  await cachedPhoto('/a', download, an)
  await cachedPhoto('/a', download, an)
  expect(download).toHaveBeenCalledTimes(1)
  await cachedPhoto('/a', download, binh)
  await cachedPhoto('/a', download, an)
  expect(download).toHaveBeenCalledTimes(3)
})

test('lần tải lỗi không được giữ lại', async () => {
  const download = vi.fn().mockRejectedValueOnce(new Error('mạng')).mockResolvedValue('ảnh')
  await expect(cachedPhoto('/b', download, an)).rejects.toThrow('mạng')
  expect(await cachedPhoto('/b', download, an)).toBe('ảnh')
})

test('chưa đăng nhập thì không giữ ảnh', async () => {
  const download = vi.fn(async () => 'ảnh')
  await cachedPhoto('/c', download, null)
  await cachedPhoto('/c', download, null)
  expect(download).toHaveBeenCalledTimes(2)
})

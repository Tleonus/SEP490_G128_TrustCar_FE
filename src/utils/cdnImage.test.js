import { describe, expect, test } from 'vitest'
import { cdnImage, cdnSrcSet } from './cdnImage'

const url = 'https://res.cloudinary.com/demo/image/upload/v17/trustcar/vehicles/TC-1/a.jpg'
const resized = (width) => `https://res.cloudinary.com/demo/image/upload/c_limit,f_auto,q_auto,w_${width}/v17/trustcar/vehicles/TC-1/a.jpg`

describe('ảnh theo kích thước hiển thị', () => {
  test('xin CDN bản nhỏ của ảnh Cloudinary', () => {
    expect(cdnImage(url, 480)).toBe(resized(480))
    expect(cdnSrcSet(url, 480)).toBe(`${resized(480)} 1x, ${resized(960)} 2x`)
  })

  test.each([
    'https://example.com/a.jpg', 'blob:http://localhost/1', '/assets/logo.png', '',
    'https://res.cloudinary.com/demo/image/authenticated/s--x--/v1/a.jpg', null, undefined,
  ])('giữ nguyên %s', (value) => {
    expect(cdnImage(value, 480)).toBe(value)
    expect(cdnSrcSet(value, 480)).toBeUndefined()
  })
})

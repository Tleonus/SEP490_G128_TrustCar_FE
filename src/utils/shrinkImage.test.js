import { expect, test } from 'vitest'
import { fitWithin } from './shrinkImage'

test.each([
  [[4000, 3000], [2560, 1920]], [[3000, 4000], [1920, 2560]], [[2560, 100], [2560, 100]], [[800, 600], [800, 600]], [[10000, 1], [2560, 1]],
])('thu ảnh %j còn %j', ([width, height], [toWidth, toHeight]) => {
  expect(fitWithin(width, height, 2560)).toEqual({ width: toWidth, height: toHeight })
})

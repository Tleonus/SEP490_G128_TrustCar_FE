// @vitest-environment jsdom

import { act, createElement, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchAnalyticsOverview } from '../api/analyticsApi'
import { useAnalyticsOverview } from './useAnalyticsOverview'

vi.mock('../api/analyticsApi', () => ({ fetchAnalyticsOverview: vi.fn() }))

let root
let screen

function Probe({ options }) {
  const state = useAnalyticsOverview(options)
  useEffect(() => { screen = state }, [state])
  return null
}

async function render(options) {
  await act(async () => root.render(createElement(Probe, { options })))
  // debounce 300 ms của khoảng ngày + promise của API
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 350)) })
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.resetAllMocks()
  screen = null
  root = createRoot(document.createElement('div'))
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

it('tắt (tài khoản không phải MANAGER): không gọi API, không lỗi, không treo trạng thái tải', async () => {
  await render({ enabled: false })
  expect(fetchAnalyticsOverview).not.toHaveBeenCalled()
  expect(screen).toMatchObject({ data: null, loading: false, error: null })
})

it('MANAGER: tải số liệu phân tích', async () => {
  fetchAnalyticsOverview.mockResolvedValue({ salesByMonth: [] })
  await render()
  expect(screen).toMatchObject({ data: { salesByMonth: [] }, loading: false, error: null })
})

it('MANAGER: lỗi 403 hiện thông báo tiếng Việt', async () => {
  fetchAnalyticsOverview.mockRejectedValue({ response: { status: 403 } })
  await render()
  expect(screen.error).toBe('Bạn không có quyền xem phân tích.')
})

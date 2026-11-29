import { describe, expect, it } from 'vitest'
import { DASHBOARD_STAGES, getInspectionDetailLink, getStageLink } from '../constants/inspectionDashboardConstants'
import { getWaitingDays } from './inspectionDashboardUtils'

describe('getWaitingDays', () => {
  const now = new Date('2026-11-11T10:00:00Z').getTime()

  it('counts whole days since intake', () => {
    expect(getWaitingDays('2026-11-08T11:00:00Z', now)).toBe(2)
    expect(getWaitingDays('2026-11-11T09:00:00Z', now)).toBe(0)
  })

  it('never goes negative when the client clock is behind', () => {
    expect(getWaitingDays('2026-11-12T00:00:00Z', now)).toBe(0)
  })

  it('returns null without a valid date', () => {
    expect(getWaitingDays(null, now)).toBeNull()
    expect(getWaitingDays('not-a-date', now)).toBeNull()
  })
})

describe('stage links', () => {
  it('sends new intakes to the inventory filtered by status', () => {
    expect(getStageLink('INCOMING')).toBe('/admin/inventory?status=INCOMING')
  })

  it('sends inspection stages to the inspection queue filtered by status', () => {
    ['DRAFT', 'UNDER_INSPECTION', 'REJECTED'].forEach((status) => {
      expect(getStageLink(status)).toBe(`/admin/inspection?status=${status}`)
    })
  })

  it('links certified cars to the certificate list', () => {
    expect(getStageLink('APPROVED_CPO')).toBe('/admin/chung-nhan')
  })

  it('covers every stage shown on the dashboard', () => {
    DASHBOARD_STAGES.forEach(({ status }) => expect(getStageLink(status)).toBeTruthy())
  })

  it('opens the inspection screen of one car', () => {
    expect(getInspectionDetailLink('abc123')).toBe('/admin/inspection/abc123')
  })
})

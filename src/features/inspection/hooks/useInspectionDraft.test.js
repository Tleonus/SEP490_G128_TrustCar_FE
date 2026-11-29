// @vitest-environment jsdom

import { act, createElement, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  getCurrentCertificate, getInspection, getInspectionVehicle, saveInspectionDraft, submitInspection,
} from '../api/inspectionApi'
import { useInspectionDraft } from './useInspectionDraft'

vi.mock('../api/inspectionApi', () => ({
  getCurrentCertificate: vi.fn(),
  getInspection: vi.fn(),
  getInspectionVehicle: vi.fn(),
  getInspectionTemplate: vi.fn(),
  loadOrCreateInspectionDraft: vi.fn(),
  requestDraftUploadSignature: vi.fn(),
  saveInspectionDraft: vi.fn(),
  submitInspection: vi.fn(),
}))

const carId = '507f1f77bcf86cd799439011'
const inspectionId = '507f1f77bcf86cd799439012'
const car = { _id: carId, status: 'UNDER_INSPECTION', mileage: 35000 }
const draft = {
  _id: inspectionId, carId, status: 'DRAFT', templateRevision: 3, odo: 36500,
  template: { format: 'CRITERIA', groups: [{ key: 'FLOOD', label: 'Ngập nước', required: true }] },
  results: [{ criterionId: 'FLOOD', outcome: 'PASS', note: '', evidenceImages: [] }],
}
const access = { read: true, write: true, submit: true, actor: 'test-inspector', retry: vi.fn() }
let root
let screen

function Probe() {
  const work = useInspectionDraft({ carId, permissions: access })
  useEffect(() => { screen = work }, [work])
  return null
}

async function render(status = 'DRAFT') {
  getCurrentCertificate.mockResolvedValue(null)
  getInspectionVehicle.mockResolvedValue({ car, openInspection: { _id: inspectionId, status } })
  getInspection.mockResolvedValue({ ...draft, status })
  await act(async () => root.render(createElement(Probe)))
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.resetAllMocks()
  root = createRoot(document.createElement('div'))
})

afterEach(async () => {
  await act(async () => root.unmount())
  vi.unstubAllGlobals()
})

it('mở phiếu theo ID từ hồ sơ xe, lưu ODO mới và chốt một lần dù bấm nộp hai lần', async () => {
  await render()
  expect(getInspection).toHaveBeenCalledExactlyOnceWith(inspectionId)
  expect(screen.canStart).toBe(false)
  expect(screen.canSubmit).toBe(true)

  const published = { ...car, status: 'AVAILABLE', cpoCertificateId: 'CPO-20261127-TEST' }
  const saved = { ...draft, odo: 36800 }
  saveInspectionDraft.mockResolvedValue(saved)
  submitInspection.mockResolvedValue({ car: published, inspectionRecord: {
    ...saved, status: 'SUBMITTED', result: 'PASSED', cpoCertificateId: published.cpoCertificateId,
  } })
  getCurrentCertificate.mockResolvedValue({ cpoCertificateId: published.cpoCertificateId, templateRevision: 3 })

  await act(async () => screen.setOdo(36800))
  await act(async () => Promise.all([screen.submit(), screen.submit()]))
  expect(saveInspectionDraft).toHaveBeenCalledExactlyOnceWith(inspectionId, { baseRevision: 3, odo: 36800 })
  expect(submitInspection).toHaveBeenCalledExactlyOnceWith(inspectionId, 3)
  expect(screen.record).toMatchObject({ status: 'SUBMITTED', result: 'PASSED' })
  expect(screen.car.status).toBe('AVAILABLE')
  expect(screen.certificate.value.templateRevision).toBe(3)
  expect(screen.canEdit).toBe(false)
})

it('mở phiếu chờ từ luồng cũ ở chế độ chỉ đọc', async () => {
  await render('PENDING_APPROVAL')
  expect(screen.record.status).toBe('PENDING_APPROVAL')
  expect(screen.canStart).toBe(false)
  expect(screen.canEdit).toBe(false)
  expect(screen.canSubmit).toBe(false)
  expect(submitInspection).not.toHaveBeenCalled()
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../services/api'
import { getInspectionFormTemplate } from './inspectionTemplateApi'

vi.mock('../../../services/api', () => ({ default: { get: vi.fn() } }))

beforeEach(() => vi.resetAllMocks())

describe('getInspectionFormTemplate', () => {
  it.each(['GASOLINE', 'ELECTRIC'])('loads the current %s template', async (templateKey) => {
    const template = { templateKey, revision: 3, groups: [{ key: 'G4_ODOMETER', questions: [] }] }
    const signal = new AbortController().signal
    api.get.mockResolvedValue({ data: { success: true, data: template } })

    await expect(getInspectionFormTemplate(templateKey, signal)).resolves.toEqual(template)
    expect(api.get).toHaveBeenCalledWith(`/inspections/form-templates/${templateKey}`, { signal })
  })

  it('returns null for the explicit missing-template response', async () => {
    api.get.mockRejectedValue({ response: { status: 409, data: { code: 'INSPECTION_TEMPLATE_NOT_AVAILABLE' } } })

    await expect(getInspectionFormTemplate('ELECTRIC')).resolves.toBeNull()
  })

  it.each([403, 404, 409, 500])('preserves unrelated HTTP %i errors', async (status) => {
    const failure = { response: { status, data: { code: 'OTHER_ERROR' } } }
    api.get.mockRejectedValue(failure)

    await expect(getInspectionFormTemplate('GASOLINE')).rejects.toBe(failure)
  })

  it('rejects a response without a valid active revision', async () => {
    api.get.mockResolvedValue({ data: { data: { templateKey: 'GASOLINE', groups: [] } } })

    await expect(getInspectionFormTemplate('GASOLINE')).rejects.toThrow('Invalid inspection template response.')
  })
})

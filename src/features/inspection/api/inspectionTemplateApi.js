import api from '../../../services/api'

export async function getInspectionFormTemplate(templateKey, signal) {
  try {
    const { data } = await api.get(`/inspections/form-templates/${encodeURIComponent(templateKey)}`, { signal })
    const template = data?.data
    if (template?.templateKey !== templateKey || !Number.isSafeInteger(template.revision) ||
        template.revision < 1 || !Array.isArray(template.groups)) {
      throw new Error('Invalid inspection template response.')
    }
    return template
  } catch (error) {
    if (error.response?.status === 409 && error.response?.data?.code === 'INSPECTION_TEMPLATE_NOT_AVAILABLE') {
      return null
    }
    throw error
  }
}

import api from '../../../services/api'

const root = '/inspections/form-template-proposals'
const proposalPath = (id) => root + '/' + encodeURIComponent(id)

export async function listTemplateProposals(params) {
  const { data } = await api.get(root, { params })
  return data.data
}

export async function getTemplateProposal(id) {
  const { data } = await api.get(proposalPath(id))
  return data.data
}

export async function saveTemplateProposal(id, draft) {
  const { baseRevision, groups, templateKey } = draft
  const { data } = id
    ? await api.put(proposalPath(id), { baseRevision, groups })
    : await api.post(root, { templateKey, baseRevision, groups })
  return data.data
}

export async function publishTemplateProposal(id) {
  const { data } = await api.post(proposalPath(id) + '/submit', { publish: true })
  const template = data?.data
  if (template?.format !== 'CRITERIA' || !Number.isSafeInteger(template.revision) || template.revision < 1) {
    throw new Error('Invalid published template response.')
  }
  return template
}

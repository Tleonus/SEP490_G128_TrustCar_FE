const keyPattern = /^[a-z0-9_-]{1,120}$/i

export const PROPOSAL_STATUS = {
  DRAFT: { label: 'Nháp', color: 'default' },
  PENDING_APPROVAL: { label: 'Nháp cũ', color: 'default' },
  APPROVED: { label: 'Đã công bố', color: 'success' },
  REJECTED: { label: 'Đã từ chối', color: 'error' },
}

export function copyCriteria(template) {
  return template.groups.map(({ key, label, required }) => ({
    key, label, required: template.format === 'CRITERIA' ? required : true,
  }))
}

export function proposalDraftIssues(groups) {
  const keys = new Set()
  const rows = groups.map(({ key, label }) => {
    const normalized = key.trim()
    const keyError = !keyPattern.test(normalized) ? 'Dùng 1-120 chữ Latin, chữ số, gạch dưới hoặc gạch ngang.'
      : keys.has(normalized) ? 'Mã tiêu chí bị trùng.' : null
    keys.add(normalized)
    return { key: keyError, label: label.trim() ? null : 'Nhập tên tiêu chí.' }
  })
  return { rows, required: !groups.some((group) => group.required) }
}

export function normalizeProposalDraft(draft) {
  return { ...draft, groups: draft.groups.map(({ key, label, required }) => ({ key: key.trim(), label: label.trim(), required })) }
}

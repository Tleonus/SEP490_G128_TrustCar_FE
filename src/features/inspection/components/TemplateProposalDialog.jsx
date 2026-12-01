import { useRef, useState } from 'react'
import { Alert, App, Button, Checkbox, Input, Modal, Tag } from 'antd'
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { getTemplateProposal, publishTemplateProposal, saveTemplateProposal } from '../api/inspectionTemplateProposalApi'
import { TEMPLATE_LABELS } from '../data/inspectionForm'
import { normalizeProposalDraft, proposalDraftIssues, PROPOSAL_STATUS } from '../data/templateProposal'
import { errorCodeOf, inspectionErrorMessage } from '../utils/inspectionErrors'
import styles from '../styles/InspectionDetailPage.module.css'

function ProposalCriteria({ editable, groups, disabled, issues, change, remove }) {
  if (!editable) return (
    <ul className={styles.templateCriteria}>
      {groups.map(({ key, label, required }) => <li key={key}>
        <span>{label}</span><span className={styles.muted}>{required ? 'Bắt buộc' : 'Tùy chọn'}</span>
      </li>)}
    </ul>
  )

  return (
    <div className={styles.proposalEditor}>
      {groups.map(({ localKey, lockedKey, key, label, required }, index) => {
        const issue = issues?.[index]
        return <div key={localKey} className={styles.proposalEditorRow}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Tên tiêu chí</span>
            <Input disabled={disabled} value={label} onChange={(event) => change(index, { label: event.target.value })} status={issue?.label ? 'error' : undefined} />
            {issue?.label && <span className={styles.fieldError}>{issue.label}</span>}
          </label>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Mã tiêu chí</span>
            <Input value={key} readOnly={Boolean(lockedKey)} disabled={disabled} maxLength={120} status={issue?.key ? 'error' : undefined}
              onChange={(event) => change(index, { key: event.target.value })} />
            {issue?.key && <span className={styles.fieldError}>{issue.key}</span>}
          </label>
          <Checkbox disabled={disabled} checked={required} aria-label={'Bắt buộc: ' + (label || 'tiêu chí mới')}
            onChange={(event) => change(index, { required: event.target.checked })}>Bắt buộc</Checkbox>
          <Button type="text" danger disabled={disabled} icon={<DeleteOutlined />} aria-label={'Xóa ' + (label || 'tiêu chí mới')} onClick={() => remove(index)} />
        </div>
      })}
    </div>
  )
}

const addRowKeys = (item) => ({ ...item, groups: item.groups.map((group, index) => ({ ...group, localKey: 'saved-' + index, lockedKey: group.key })) })
const canEditStatus = (status) => status === 'DRAFT' || status === 'PENDING_APPROVAL'

export default function TemplateProposalDialog({ initial, access, template, onClose, onPublished, onRefresh }) {
  const { message } = App.useApp()
  const [draft, setDraft] = useState(() => addRowKeys(initial))
  const [saved, setSaved] = useState(initial)
  const [dirty, setDirty] = useState(!initial._id)
  const [action, setAction] = useState(null)
  const [error, setError] = useState(null)
  const [showIssues, setShowIssues] = useState(false)
  const lock = useRef(false)
  const rowSequence = useRef(0)

  const owner = saved.submittedBy?._id ?? saved.submittedBy
  const editable = access.write && canEditStatus(saved.status) && (!saved._id || String(owner) === String(access.actor))
  const stale = template?.revision > saved.baseRevision
  const needsRebase = template?.revision > draft.baseRevision
  const issues = proposalDraftIssues(draft.groups)
  const state = PROPOSAL_STATUS[saved.status]

  function edit(next) {
    setDraft(next)
    setDirty(true)
    setError(null)
  }

  async function perform(name, work) {
    if (lock.current) return
    lock.current = true
    setAction(name)
    setError(null)
    try {
      await work()
    } catch (cause) {
      const code = errorCodeOf(cause)
      const detail = code === 'FORM_REVISION_CONFLICT'
        ? 'Mẫu đang áp dụng vừa thay đổi. Đối chiếu các tiêu chí và cập nhật phiên bản cơ sở trước khi nộp lại.'
        : inspectionErrorMessage(cause, name === 'submit' ? 'Không nộp được mẫu. Vui lòng thử lại.' : 'Không xử lý được bản soạn. Vui lòng thử lại.')
      setError({ code, detail })
      if (code === 'FORM_REVISION_CONFLICT') onRefresh()
    } finally {
      lock.current = false
      setAction(null)
    }
  }

  function accept(proposal) {
    setSaved(proposal)
    setDraft(addRowKeys(proposal))
    setShowIssues(false)
    setDirty(false)
  }

  function validateDraft() {
    setShowIssues(true)
    return !issues.required && !issues.rows.some((row) => row.key || row.label)
  }

  async function persistDraft() {
    const proposal = await saveTemplateProposal(saved._id, normalizeProposalDraft(draft))
    accept(proposal)
    return proposal
  }

  function save() {
    if (!validateDraft()) return
    return perform('save', async () => {
      await persistDraft()
      onRefresh()
      message.success('Đã lưu bản nháp.')
    })
  }

  function submit() {
    if (!validateDraft()) return
    return perform('submit', async () => {
      const proposal = dirty ? await persistDraft() : saved
      const published = await publishTemplateProposal(proposal._id)
      message.success('Đã áp dụng Mẫu v' + published.revision + '.')
      onPublished()
    })
  }

  function reload() {
    return perform('reload', async () => {
      const next = await getTemplateProposal(saved._id)
      if (dirty && editable && canEditStatus(next.status)) {
        setSaved(next)
      } else {
        accept(next)
      }
      onRefresh()
    })
  }

  return (
    <Modal title={saved._id ? 'Bản soạn mẫu kiểm định' : 'Soạn mẫu kiểm định'} open centered width={850}
      mask={{ closable: false }} closable={!action} keyboard={!action} onCancel={() => onClose(dirty)}
      styles={{ body: { maxHeight: 'min(68dvh, 640px)', overflowY: 'auto', overscrollBehavior: 'contain' } }}
      footer={<div className={styles.actionButtons}>
        <Button disabled={Boolean(action)} onClick={() => onClose(dirty)}>Đóng</Button>
        {editable && <>
          <Button disabled={!dirty || Boolean(action)} loading={action === 'save'} onClick={save}>Lưu nháp</Button>
          {access.submit && <Button type="primary" disabled={needsRebase || Boolean(action)} loading={action === 'submit'}
            onClick={submit}>Nộp mẫu</Button>}
        </>}
      </div>}>
      <div className={styles.proposalDialog}>
        <div className={styles.reference}>
          <strong>{TEMPLATE_LABELS[draft.templateKey]}</strong>
          <span>Mẫu cơ sở v{draft.baseRevision}</span>
          <Tag color={state?.color}>{state?.label ?? saved.status}</Tag>
        </div>
        {editable && access.submit && <p className={styles.cardDesc}>Mẫu mới có hiệu lực với các phiếu mở sau khi nộp.</p>}
        {saved.reviewNote && <Alert showIcon type="info" title="Ghi chú của bản soạn cũ" description={saved.reviewNote} />}
        {error && <Alert showIcon type="error" title={error.detail}
          action={error.code === 'TEMPLATE_PROPOSAL_STATE_CONFLICT'
            ? <Button size="small" onClick={reload} loading={action === 'reload'}>Tải lại</Button> : undefined} />}
        {stale && editable && <Alert showIcon type="warning" title={'Mẫu đang áp dụng là v' + template.revision}
          description={needsRebase
            ? 'Đối chiếu bản soạn với các tiêu chí đang áp dụng trước khi đổi mẫu cơ sở.'
            : 'Rà lại các tiêu chí trước khi nộp mẫu.'}
          action={needsRebase && <Button size="small" disabled={Boolean(action)}
            onClick={() => edit({ ...draft, baseRevision: template.revision })}>Dùng mẫu v{template.revision}</Button>} />}
        {stale && editable && <details className={styles.templateComparison}>
          <summary>Tiêu chí trong mẫu đang áp dụng</summary>
          <ProposalCriteria groups={template.groups.map((group) => ({ ...group, required: template.format === 'CRITERIA' ? group.required : true }))} />
        </details>}
        <fieldset className={styles.proposalFields} disabled={Boolean(action)}>
          <legend>Tiêu chí kiểm định</legend>
          <ProposalCriteria groups={draft.groups} editable={editable} disabled={Boolean(action)}
            issues={showIssues ? issues.rows : null}
            change={(index, patch) => edit({
              ...draft, groups: draft.groups.map((row, i) => i === index ? { ...row, ...patch } : row),
            })}
            remove={(index) => edit({ ...draft, groups: draft.groups.filter((_, i) => i !== index) })}
          />
          {editable && <Button icon={<PlusOutlined />} disabled={Boolean(action)} onClick={() => {
            const localKey = 'new-' + rowSequence.current++
            edit({ ...draft, groups: [...draft.groups, { key: '', label: '', required: true, localKey }] })
          }}>Thêm tiêu chí</Button>}
          {editable && showIssues && issues.required && <p className={styles.fieldError} role="alert">Cần ít nhất một tiêu chí bắt buộc.</p>}
        </fieldset>
      </div>
    </Modal>
  )
}

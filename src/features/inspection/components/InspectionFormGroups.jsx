import { Collapse, Input, Tag } from 'antd'
import { INSPECTION_LIMITS } from '../constants/inspectionConstants'
import InspectionQuestion from './InspectionQuestion'
import MinorDefectEditor from './MinorDefectEditor'
import PhotoUploader from './PhotoUploader'
import styles from '../styles/InspectionDetailPage.module.css'

export default function InspectionFormGroups({ checklist, state, disabled, issues, activeGroup, setActiveGroup, setAnswer, changeGroup, uploadEvidence }) {
  const items = checklist.map((definition) => {
    const group = state.groups.find(({ groupKey }) => groupKey === definition.key)
    const questions = definition.questions ?? []
    const groupIssues = issues.filter(({ groupKey }) => groupKey === definition.key)
    const update = (patch) => changeGroup(definition.key, (current) => ({ ...current, ...patch }))
    const filled = questions.filter(({ id }) => state.answers[id] != null && state.answers[id] !== '').length
    const noteId = 'group-note-' + definition.key
    return {
      key: definition.key,
      label: (
        <span className={styles.collapseLabel}>
          {definition.label}
          <Tag>{filled}/{questions.length} câu</Tag>
          {groupIssues.length > 0 && <Tag color="warning">{groupIssues.length} cần kiểm tra</Tag>}
        </span>
      ),
      children: (
        <div className={styles.questions}>
          {questions.map((question) => (
            <InspectionQuestion key={question.id} question={question} value={state.answers[question.id]}
              onChange={(value) => setAnswer(question.id, value)} disabled={disabled} uploadEvidence={uploadEvidence}
              issues={groupIssues.filter(({ questionId }) => questionId === question.id)} />
          ))}
          <label className={styles.field} htmlFor={noteId}>
            <span className={styles.fieldLabel}>Ghi chú kỹ thuật của tiêu chí</span>
            <Input.TextArea id={noteId} value={group.note} rows={2} maxLength={INSPECTION_LIMITS.NOTE_MAX_LENGTH}
              disabled={disabled} onChange={(event) => update({ note: event.target.value })} />
          </label>
          {definition.requiresOdometerPhoto && (
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Ảnh đồng hồ ODO *</span>
              <PhotoUploader photos={group.odometerPhoto ? [group.odometerPhoto] : []} max={1} disabled={disabled} compact
                label="Thêm ảnh ODO" uploadEvidence={uploadEvidence}
                onAdd={(url) => update({ odometerPhoto: url })} onRemove={() => update({ odometerPhoto: null })} />
            </div>
          )}
          <div className={styles.field}>
            <span className={styles.fieldLabel}>Ảnh bằng chứng của tiêu chí</span>
            <PhotoUploader photos={group.photos} max={INSPECTION_LIMITS.GROUP_PHOTOS_MAX} disabled={disabled} compact
              label="Thêm ảnh tiêu chí" uploadEvidence={uploadEvidence}
              onAdd={(url) => changeGroup(definition.key, (current) => ({
                ...current, photos: [...current.photos, url].slice(0, INSPECTION_LIMITS.GROUP_PHOTOS_MAX),
              }))}
              onRemove={(index) => changeGroup(definition.key, (current) => ({
                ...current, photos: current.photos.filter((_, i) => i !== index),
              }))} />
          </div>
          {(definition.minorDefectTypes?.length > 0 || group.minorDefects.length > 0) && (
            <div className={styles.field}>
              <h3 className={styles.fieldLabel}>Lỗi nhỏ</h3>
              <MinorDefectEditor groupDef={definition} defects={group.minorDefects} uploadEvidence={uploadEvidence}
                disabled={disabled} onChange={(next) => changeGroup(definition.key, (current) => ({
                  ...current, minorDefects: typeof next === 'function' ? next(current.minorDefects) : next,
                }))} />
            </div>
          )}
        </div>
      ),
    }
  })
  return <Collapse accordion activeKey={activeGroup}
    onChange={(keys) => setActiveGroup((Array.isArray(keys) ? keys[0] : keys) ?? '')} items={items} />
}

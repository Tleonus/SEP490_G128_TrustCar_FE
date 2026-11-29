import { Collapse, Input, InputNumber, Select, Tag } from 'antd'
import { PaperClipOutlined } from '@ant-design/icons'
import { formatMileage } from '../../../utils/format'
import { ITEM_RESULT_COLOR, ITEM_RESULT_LABEL } from '../constants/inspectionConstants'
import { ODO_FIELD, resultField } from '../data/criteriaForm'
import PhotoUploader from './PhotoUploader'
import styles from '../styles/InspectionDetailPage.module.css'

const outcomes = Object.entries(ITEM_RESULT_LABEL).map(([value, label]) => ({ value, label }))

function CriterionRow({ definition, row, issues, editable, disabled, change, uploadEvidence }) {
  const { key, label, required } = definition
  const evidence = row?.evidenceImages ?? []
  const field = resultField(key)
  const hasEvidence = Boolean(row?.note || evidence.length)
  return (
    <li className={styles.criterionRow} id={field}>
      <div className={styles.criterionMain}>
        <div>
          <h3 id={field + '-title'}>{label}</h3>
          <span className={styles.muted}>{required ? 'Bắt buộc' : 'Tùy chọn'}</span>
        </div>
        {editable ? (
          <Select aria-labelledby={field + '-title'} aria-describedby={issues.length ? field + '-error' : undefined}
            virtual={false} disabled={disabled} placeholder="Chưa chấm" value={row?.outcome ?? undefined} options={outcomes}
            status={issues.length ? 'error' : undefined} onChange={(outcome) => change(() => ({ outcome }))} />
        ) : (
          <Tag color={ITEM_RESULT_COLOR[row?.outcome] ?? 'default'}>{ITEM_RESULT_LABEL[row?.outcome] ?? 'Chưa chấm'}</Tag>
        )}
      </div>
      {issues.length > 0 && <p id={field + '-error'} className={styles.fieldError}>{issues.map((issue) => issue.message).join(' ')}</p>}
      {(editable || hasEvidence) && (
        <Collapse className={styles.evidenceDisclosure} ghost items={[{
          key: 'evidence',
          label: <><PaperClipOutlined /> Ghi chú và ảnh{evidence.length ? ' (' + evidence.length + ')' : ''}</>,
          children: (
            <div className={styles.evidenceBody}>
              {editable ? (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Ghi chú (tùy chọn)</span>
                  <Input.TextArea rows={2} disabled={disabled} value={row?.note ?? ''} maxLength={1000} showCount
                    onChange={(event) => {
                      const note = event.target.value
                      change(() => ({ note }))
                    }} />
                </label>
              ) : row?.note && <p className={styles.criterionNote}>{row.note}</p>}
              {(editable || evidence.length > 0) && (
                <PhotoUploader photos={evidence} max={5} disabled={!editable || disabled} compact label="Thêm ảnh" ariaLabel={'Thêm ảnh cho ' + label}
                  uploadEvidence={uploadEvidence}
                  onAdd={(url) => change((current) => ({ evidenceImages: [...current.evidenceImages, url].slice(0, 5) }))}
                  onRemove={(index) => change((current) => ({ evidenceImages: current.evidenceImages.filter((_, i) => i !== index) }))} />
              )}
            </div>
          ),
        }]} />
      )}
    </li>
  )
}

export default function CriteriaInspectionForm({ work, disabled }) {
  const { state, checklist, car, serverIssues } = work
  const editable = work.canEdit
  const required = checklist.filter((group) => group.required)
  const scored = required.filter(({ key }) => Object.hasOwn(state.results, key) && state.results[key].outcome).length
  const visibleIssues = [
    ...serverIssues,
    ...work.violations.filter(({ field, blocksSave }) => blocksSave || (field === ODO_FIELD && state.odo != null)),
  ]
  const odoIssues = visibleIssues.filter(({ field }) => field === ODO_FIELD)
  return (
    <section className={styles.card} id="inspection-criteria" aria-labelledby="inspection-criteria-title">
      <header className={styles.cardHead}>
        <h2 className={styles.cardTitle} id="inspection-criteria-title">Tiêu chí kiểm định</h2>
        <span className={styles.completion} aria-live="polite">
          <strong>{scored}/{required.length}</strong> tiêu chí bắt buộc đã chấm
        </span>
      </header>
      <div className={styles.odoField} id="odo">
        <div>
          {editable ? (
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Số km thực đo</span>
              <InputNumber className={styles.fieldControl} min={0} max={Number.MAX_SAFE_INTEGER} step={1}
                disabled={disabled} value={state.odo} suffix="km" onChange={work.setOdo} status={odoIssues.length ? 'error' : undefined}
                aria-invalid={odoIssues.length ? true : undefined}
                aria-describedby={
                  odoIssues.length ? 'inspection-odo-error' : Number.isFinite(car?.mileage) ? 'inspection-odo-minimum' : undefined
                } />
            </label>
          ) : <div className={styles.field}>
            <span className={styles.fieldLabel}>Số km thực đo</span>
            <strong>{state.odo == null ? 'Chưa ghi nhận' : formatMileage(state.odo)}</strong>
          </div>}
        </div>
        {odoIssues.length > 0 && <p id="inspection-odo-error" className={styles.fieldError}>{odoIssues.map(({ message }) => message).join(' ')}</p>}
        {editable && odoIssues.length === 0 && Number.isFinite(car?.mileage) && (
          <p id="inspection-odo-minimum" className={styles.cardDesc}>Tối thiểu {formatMileage(car.mileage)} theo hồ sơ xe.</p>
        )}
      </div>
      <ol className={styles.criterionList}>
        {checklist.map((definition) => (
          <CriterionRow key={definition.key} definition={definition}
            row={Object.hasOwn(state.results, definition.key) ? state.results[definition.key] : null}
            editable={editable} disabled={disabled} issues={visibleIssues.filter(({ field }) => field === resultField(definition.key))}
            change={(update) => work.changeResult(definition.key, update)} uploadEvidence={work.uploadEvidence} />
        ))}
      </ol>
      {!work.canEdit && work.canSubmit && work.violations.length > 0 && (
        <p className={styles.cardDesc}>Kiểm định viên cần hoàn tất số km và các tiêu chí bắt buộc trước khi nộp.</p>
      )}
    </section>
  )
}

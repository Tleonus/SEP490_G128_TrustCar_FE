import { ArrowRightOutlined } from '@ant-design/icons'
import { Button } from 'antd'
import { isBlank, VEHICLE_TYPE } from './assessmentRules'
import PhotoSection from './PhotoSection'
import SelfAssessmentSection from './SelfAssessmentSection'
import VehicleSection from './VehicleSection'
import styles from './SellCar.module.css'

/**
 * Phiếu đang nhập. Phiếu mới chỉ hỏi loại xe; phiếu nháp cũ đã có nội dung thì hiện đủ để không mất gì.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F75
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F87
 */
export default function AssessmentForm({ template, form, assessmentId, busy, waiting, ensureDraft, onBusyChange, onSave, onSubmit }) {
  const { fields } = template
  const started = !isBlank(form.answers[VEHICLE_TYPE]) || Object.values(form.answers).some((value) => !isBlank(value))
  return (
    <div className={styles.stack}>
      <VehicleSection fields={fields} form={form} disabled={Boolean(busy)} />
      {started && <>
        <SelfAssessmentSection fields={fields} onsite={(template.criteria ?? []).filter(({ onsite }) => onsite)} form={form} disabled={Boolean(busy)} />
        <PhotoSection fields={fields} form={form} assessmentId={assessmentId} disabled={Boolean(busy)} ensureDraft={ensureDraft} onBusyChange={onBusyChange} />
        <div className={styles.actions}>
          <Button size="large" disabled={waiting} loading={busy === 'save'} onClick={onSave}>Lưu nháp</Button>
          <Button type="primary" size="large" icon={<ArrowRightOutlined />} loading={busy === 'submit'} disabled={waiting} onClick={onSubmit}>Nộp phiếu kiểm định</Button>
        </div>
      </>}
    </div>
  )
}

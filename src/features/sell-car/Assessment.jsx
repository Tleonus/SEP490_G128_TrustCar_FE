import { Alert, Button, Input, Radio } from 'antd'
import {
  ArrowRightOutlined, CameraOutlined, CarOutlined, CheckCircleOutlined, EditOutlined,
  ExclamationCircleOutlined, FileDoneOutlined, PhoneOutlined, SaveOutlined, ToolOutlined,
} from '@ant-design/icons'
import { answerLabels, canValue, photoSlots, policy, vehicleFields } from './sellCarMock'
import { Field, PhotoHint, PhotoInput, Section, StatusTag, Timestamp } from './SellCarCommon'
import styles from './SellCar.module.css'

const answerOptions = Object.entries(answerLabels).map(([value, label]) => ({ value, label }))
const statusIcons = {
  pass: <CheckCircleOutlined />,
  fail: <ExclamationCircleOutlined />,
  incomplete: <FileDoneOutlined />,
}

export function AssessmentForm({ draft, errors, saving, saved, submitting, onDraftChange, onSave, onSubmit, onCancel }) {
  const busy = saving || submitting
  function change(group, id, value) {
    onDraftChange({ ...draft, [group]: { ...draft[group], [id]: value } })
  }

  return (
    <form className={styles.stack} onSubmit={onSubmit} noValidate>
      <Section title="Thông tin xe" icon={<CarOutlined />} description="Điền theo giấy tờ xe và số km đang hiển thị.">
        <div className={styles.fieldGrid}>
          {vehicleFields.map(({ id, label, required, placeholder, min, maxLength }) => (
            <Field key={id} id={`sell-${id}`} label={label} required={required} error={errors[id]}>
              <Input
                id={`sell-${id}`} size="large" value={draft.vehicle[id] ?? ''} placeholder={placeholder}
                inputMode={min === undefined ? 'text' : 'numeric'} maxLength={maxLength ?? 8}
                disabled={busy}
                aria-required={required} aria-invalid={Boolean(errors[id])}
                aria-describedby={errors[id] ? `sell-${id}-error` : undefined} status={errors[id] ? 'error' : undefined}
                onChange={(event) => change('vehicle', id, event.target.value)}
              />
            </Field>
          ))}
        </div>
      </Section>

      <Section title="Tiêu chí tự đánh giá" icon={<FileDoneOutlined />} description="Chọn câu trả lời phù hợp với tình trạng hiện tại của xe.">
        {policy.groups.map(({ label, criteria }) => (
          <div className={styles.criteriaGroup} key={label}>
            <h3>{label}</h3>
            {criteria.map((item) => (
              <div className={styles.criterion} key={item.id}>
                <div id={`criterion-${item.id}`}>
                  <strong>{item.label}{!item.onsite && <span className={styles.required} aria-hidden="true"> *</span>}</strong>
                  {item.photos && <small>Cần ảnh minh chứng</small>}
                </div>
                {item.onsite ? (
                  <span className={styles.onsite}><ToolOutlined /> Kiểm tra trực tiếp</span>
                ) : (
                  <Radio.Group
                    aria-labelledby={`criterion-${item.id}`} name={item.id} options={answerOptions}
                    optionType="button" disabled={busy} value={draft.answers[item.id]}
                    onChange={(event) => change('answers', item.id, event.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
        ))}
      </Section>

      <Section title="Ảnh xe" icon={<CameraOutlined />} description="Chụp rõ xe theo các góc bên dưới.">
        <div className={styles.photoGrid}>
          {photoSlots.map((slot) => (
            <PhotoInput key={slot.id} slot={slot} photo={draft.photos[slot.id]} disabled={busy}
              onChange={(photo) => change('photos', slot.id, photo)} />
          ))}
        </div>
        <PhotoHint />
      </Section>

      <div className={styles.actions}>
        {onCancel && <Button onClick={onCancel} disabled={saving || submitting}>Về kết quả</Button>}
        {saved && <span className={styles.savedDraft} role="status"><CheckCircleOutlined /> Đã lưu bản nháp</span>}
        <div className={styles.endActions}>
          <Button size="large" icon={<SaveOutlined />} onClick={onSave} loading={saving} disabled={submitting}>Lưu nháp</Button>
          <Button size="large" type="primary" htmlType="submit" icon={<ArrowRightOutlined />} loading={submitting} disabled={saving}>Nộp phiếu</Button>
        </div>
      </div>
    </form>
  )
}

export function AssessmentResult({ assessment }) {
  const { result, submittedAt, revision } = assessment
  const { status, score, completeness, missing, exclusions, onsite } = result
  return (
    <Section title="Kết quả sơ bộ" icon={statusIcons[status]} className={styles.resultPanel}>
      <div className={styles.resultMeta}>
        <StatusTag status={status} />
        <span><Timestamp value={submittedAt} /> · Mẫu {revision}</span>
      </div>
      <dl className={styles.metrics}>
        <div><dt>Tỷ lệ đạt</dt><dd>{score == null ? 'Chưa đủ dữ liệu' : `${score}%`}</dd></div>
        <div><dt>Độ đầy đủ</dt><dd>{completeness == null ? 'Chưa đủ dữ liệu' : `${completeness}%`}</dd></div>
      </dl>
      {exclusions.length > 0 && (
        <Alert className={styles.notice} showIcon type="warning" title="Có tiêu chí loại trừ" description={exclusions.join(' · ')} />
      )}
      {status === 'fail' && !exclusions.length && <p>Tỷ lệ đạt thấp hơn mức {policy.passingScore}% của bộ tiêu chí mẫu.</p>}
      {missing.length > 0 && (
        <div className={styles.summaryBlock}>
          <h3>Mục còn thiếu <span className={styles.count}>{missing.length}</span></h3>
          <ul className={styles.missingList}>{missing.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      )}
      {onsite.length > 0 && (
        <div className={styles.summaryBlock}>
          <h3><ToolOutlined aria-hidden="true" /> Kiểm tra trực tiếp</h3>
          <ul className={styles.missingList}>{onsite.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      )}
    </Section>
  )
}

export function CustomerResult({ assessment, onEdit, onValue, onContact, editDisabled }) {
  const eligible = canValue(assessment)
  return (
    <div className={styles.stack}>
      <AssessmentResult assessment={assessment} />
      {!eligible && (
        <Alert showIcon type="info" title="Chưa thể xem giá tham khảo"
          description="Chính sách mẫu mở định giá khi xe đạt sơ bộ. Bạn vẫn có thể liên hệ showroom." />
      )}
      <div className={styles.actions}>
        <Button size="large" icon={<EditOutlined />} onClick={onEdit} disabled={editDisabled}>Chỉnh sửa phiếu</Button>
        <div className={styles.endActions}>
          {eligible && <Button size="large" onClick={onValue}>Xem giá tham khảo</Button>}
          <Button type="primary" size="large" icon={<PhoneOutlined />} onClick={onContact}>Liên hệ showroom</Button>
        </div>
      </div>
    </div>
  )
}

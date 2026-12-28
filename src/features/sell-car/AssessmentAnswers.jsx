import { useState } from 'react'
import { ArrowRightOutlined, CameraOutlined, CarOutlined, FileDoneOutlined, SafetyCertificateOutlined } from '@ant-design/icons'
import { Alert, Button, Tag } from 'antd'
import { groupAnswers } from './assessmentRules'
import { SavedPhoto } from './PhotoField'
import { missingPhotoIds } from './photoRules'
import { PhotosRequiredAlert, Section, Timestamp } from './SellCarCommon'
import common from './SellCar.module.css'
import photos from './PhotoSection.module.css'
import styles from './AssessmentForm.module.css'

const number = new Intl.NumberFormat('vi-VN')
/** Năm sản xuất không có dấu chấm ngăn cách; chỉ định dạng số có đơn vị. */
const valueText = ({ value, unit }) => (unit ? `${typeof value === 'number' ? number.format(value) : value} ${unit}` : String(value))

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F86 */
export function VehicleAnswers({ items }) {
  return (
    <dl className={common.costs}>
      {items.map((item) => <div key={item.id}><dt>{item.label}</dt><dd>{valueText(item)}</dd></div>)}
    </dl>
  )
}

/** Mức đánh giá kèm nguyên văn ý kiến của khách; mục không có mức và ý kiến hiện `skipped`. */
export function RatedList({ items, skipped }) {
  return (
    <ul className={styles.answers}>
      {items.map(({ id, label, result, note }) => (
        <li key={id}>
          <div className={styles.answerHead}>
            <strong>{label}</strong>
            {result ? <Tag>{result}</Tag> : !note && <span className={styles.skipped}>{skipped}</span>}
          </div>
          {note && <p>{note}</p>}
        </li>
      ))}
    </ul>
  )
}

function SentPhotos({ groups, assessmentId }) {
  const [open, setOpen] = useState(false)
  const total = groups.reduce((sum, { photoIds }) => sum + photoIds.length, 0)
  if (!open) return <Button icon={<CameraOutlined />} onClick={() => setOpen(true)}>Xem {total} ảnh đã gửi</Button>
  return (
    <div className={photos.staffGroups}>
      {groups.map(({ id, label, photoIds }) => (
        <section key={id} data-many={photoIds.length > 1}>
          <h3>{label}</h3>
          <div className={photos.staffThumbs}>
            {photoIds.map((photoId, index) => <SavedPhoto key={photoId} assessmentId={assessmentId} evidenceId={photoId} alt={`${label}, ảnh ${index + 1}`} />)}
          </div>
        </section>
      ))}
    </div>
  )
}

/** Khách xem lại đúng những gì đã nộp. */
export function SubmittedAnswers({ fields, answers, assessmentId }) {
  const { vehicle, criteria, otherCriteria, photos: sent } = groupAnswers(fields, answers)
  const rated = [...criteria.filter(({ assessed }) => assessed), ...otherCriteria]
  return <>
    <Section title="Thông tin xe" icon={<CarOutlined />}><VehicleAnswers items={vehicle} /></Section>
    <Section title="Kết quả tự đánh giá sơ bộ" icon={<FileDoneOutlined />}>
      {rated.length ? <RatedList items={rated} skipped="Chưa có đánh giá" /> : <p>Bạn không tự đánh giá mục nào. Showroom sẽ kiểm tra khi xem xe.</p>}
    </Section>
    {sent.length > 0 && <Section title="Ảnh xe" icon={<CameraOutlined />}><SentPhotos groups={sent} assessmentId={assessmentId} /></Section>}
  </>
}

const STATUS_TEXT = {
  PRELIMINARY_ELIGIBLE: 'Đạt sơ bộ', PRELIMINARY_INELIGIBLE: 'Chưa đạt sơ bộ', NEEDS_INFORMATION: 'Cần bổ sung thông tin',
}
const percent = (ratio) => (ratio == null ? 'Chưa đủ dữ liệu' : `${Math.round(ratio * 100)}%`)

/**
 * Nội dung phiếu đã nộp. Chỉ phiếu cũ còn mức đánh giá mới có kết quả sơ bộ.
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F91
 */
export default function AssessmentSummary({ assessment, assessmentId, template, answers, waiting, onContinue, onRestart }) {
  const outdated = missingPhotoIds(template?.fields, answers).length > 0
  const result = assessment.assessment
  const eligible = result?.status === 'PRELIMINARY_ELIGIBLE'
  const labels = new Map((template?.criteria ?? []).map((item) => [item.id, item.label]))
  const named = (ids) => (ids ?? []).map((id) => labels.get(id) ?? id)
  const onsite = named(result?.inPersonCriterionIds)
  const excluded = named(result?.excludedByCriterionIds)
  return (
    <div className={common.stack}>
      {result?.score == null ? <Section title="Đã nộp phiếu" icon={<SafetyCertificateOutlined />} className={common.resultPanel}
        description="Xem lại nội dung bên dưới, rồi bấm Tiếp tục gửi hồ sơ để gửi cho showroom.">
        {assessment.submittedAt && <p>Nộp lúc <Timestamp value={assessment.submittedAt} /></p>}
      </Section> : <Section title="Kết quả kiểm định sơ bộ" icon={<SafetyCertificateOutlined />} className={common.resultPanel}>
        <div className={common.resultMeta}>
          <Tag color={eligible ? 'green' : 'default'}>{STATUS_TEXT[result?.status] ?? 'Chưa có kết quả'}</Tag>
          <span>Mẫu {assessment.revision}{assessment.submittedAt && <> · <Timestamp value={assessment.submittedAt} /></>}</span>
        </div>
        <dl className={common.metrics}>
          <div><dt>Tỷ lệ đạt</dt><dd>{percent(result?.score)}</dd></div>
          <div><dt>Độ đầy đủ</dt><dd>{percent(result?.completeness)}</dd></div>
        </dl>
        {excluded.length > 0 && <Alert className={common.notice} showIcon type="warning" title="Cần showroom kiểm tra lại" description={excluded.join(' · ')} />}
        {onsite.length > 0 && <div className={common.summaryBlock}><h3>Kiểm tra trực tiếp tại showroom</h3><ul className={common.missingList}>{onsite.map((item) => <li key={item}>{item}</li>)}</ul></div>}
        {result?.reasons?.includes('REQUIRED_CRITERIA_UNVERIFIED') && <p>Còn tiêu chí cần được xác minh trước khi định giá.</p>}
      </Section>}
      {outdated && <PhotosRequiredAlert waiting={waiting} onRestart={onRestart} />}
      {result?.score != null && !eligible && !outdated && <Alert showIcon type="info" title="Bạn vẫn có thể gửi hồ sơ"
        description="Nhân viên kiểm định sẽ xem các mục chưa đạt hoặc còn thiếu trước khi trả lời." />}
      {template && <SubmittedAnswers fields={template.fields} answers={answers} assessmentId={assessmentId} />}
      <div className={common.actions}>
        <span />
        <Button size="large" type="primary" disabled={waiting || outdated} icon={<ArrowRightOutlined />} onClick={onContinue}>Tiếp tục gửi hồ sơ</Button>
      </div>
    </div>
  )
}

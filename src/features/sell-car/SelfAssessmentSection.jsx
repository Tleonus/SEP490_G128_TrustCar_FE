import { CheckOutlined, DeleteOutlined, FileDoneOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Modal, Tag } from 'antd'
import { clearedPlace, criteriaOf, freePlace, GROUP, hasContent, isOpen, placesOf } from './assessmentRules'
import { FormField } from './DynamicField'
import { Section } from './SellCarCommon'
import common from './SellCar.module.css'
import styles from './AssessmentForm.module.css'

function Comment({ note, form, disabled }) {
  return <FormField field={{ ...note, required: true }} label="Ý kiến của bạn" value={form.answers[note.id]} disabled={disabled}
    missing={form.missing.includes(note.id)} onChange={(id, value) => form.change({ [id]: value })} />
}

/**
 * Khách chọn tiêu chí muốn tự đánh giá; tiêu chí không chọn thì bỏ qua. Không có mức đánh giá, chỉ có ý kiến.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F81
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F90
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F83
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F85
 */
export default function SelfAssessmentSection({ fields, onsite, form, disabled }) {
  const { answers, opened, missing, change, setOpened } = form
  const [modal, dialogs] = Modal.useModal()
  const criteria = criteriaOf(fields)
  const others = placesOf(fields, GROUP.SELF_OTHER)
  const picked = criteria.filter((item) => isOpen(item, answers, opened))
  const added = others.filter((place) => isOpen(place, answers, opened))
  const next = freePlace(others, answers, opened)

  function close(place, title) {
    const apply = () => {
      change(clearedPlace(place))
      setOpened(place.id, false)
    }
    if (!hasContent(place, answers)) return apply()
    return modal.confirm({ title, content: 'Ý kiến đã nhập ở mục này sẽ bị xóa.', okText: 'Bỏ mục này', cancelText: 'Giữ lại', onOk: apply })
  }

  return (
    <Section title="Kết quả tự đánh giá sơ bộ" icon={<FileDoneOutlined />}
      description="Chọn những mục bạn muốn nói thêm rồi ghi ý kiến. Không bắt buộc; showroom sẽ kiểm tra lại khi xem xe trực tiếp.">
      {dialogs}
      {onsite.map((criterion) => (
        <div className={common.criterion} key={criterion.id}><strong>{criterion.label}</strong><Tag>Kiểm tra trực tiếp</Tag></div>
      ))}
      <div className={styles.picker} role="group" aria-label="Chọn tiêu chí muốn tự đánh giá">
        {criteria.map((item) => {
          const open = picked.includes(item)
          return <Button key={item.id} type={open ? 'primary' : 'default'} icon={open ? <CheckOutlined /> : <PlusOutlined />} aria-pressed={open}
            disabled={disabled} onClick={() => (open ? close(item, `Bỏ đánh giá "${item.label}"?`) : setOpened(item.id, true))}>{item.label}</Button>
        })}
        <Button type="dashed" icon={<PlusOutlined />} disabled={disabled || !next} onClick={() => setOpened(next.id, true)}>
          {next ? 'Khác' : `Đã thêm đủ ${others.length} tiêu chí khác`}
        </Button>
      </div>
      {picked.length + added.length > 0 && <ul className={styles.rated}>
        {picked.map((item) => (
          <li key={item.id} className={styles.item}>
            <div className={styles.itemHead}><h3>{item.label}</h3></div>
            {item.guidance && <p className={styles.guide}><strong>Cách tự kiểm tra: </strong>{item.guidance}</p>}
            <Comment note={item.note} form={form} disabled={disabled} />
          </li>
        ))}
        {added.map((place) => (
          <li key={place.id} className={styles.item}>
            <div className={styles.itemHead}>
              <h3>Tiêu chí khác</h3>
              <Button size="small" icon={<DeleteOutlined />} disabled={disabled} aria-label={`Xóa tiêu chí ${answers[place.name.id] || 'khác'}`}
                onClick={() => close(place, `Xóa tiêu chí "${answers[place.name.id] || 'khác'}"?`)}>Xóa</Button>
            </div>
            <FormField field={{ ...place.name, required: true }} label="Tên tiêu chí" value={answers[place.name.id]} disabled={disabled}
              missing={missing.includes(place.name.id)} onChange={(id, value) => change({ [id]: value })} />
            <Comment note={place.note} form={form} disabled={disabled} />
          </li>
        ))}
      </ul>}
    </Section>
  )
}

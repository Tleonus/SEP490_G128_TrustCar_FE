import { CheckOutlined, DeleteOutlined, FileDoneOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Modal, Tag } from 'antd'
import { clearedPlace, criteriaOf, freePlace, GROUP, hasContent, isOpen, placesOf } from './assessmentRules'
import { FormField } from './DynamicField'
import { Section } from './SellCarCommon'
import common from './SellCar.module.css'
import styles from './AssessmentForm.module.css'

/** Mức đánh giá và ý kiến; nhập một trong hai là đủ nên sửa ô nào cũng bỏ cảnh báo chung. */
function Rating({ place, form, disabled }) {
  const { answers, missing, change } = form
  const { result, note } = place
  const props = (field) => ({ field, value: answers[field.id], disabled, missing: missing.includes(field.id) })
  return <>
    <FormField {...props(result)} label="Mức đánh giá" onChange={(id, value) => change({ [id]: value })} />
    {note && <FormField {...props(note)} label="Ý kiến của bạn" onChange={(id, value) => change({ [id]: value }, [result.id])} />}
  </>
}

/**
 * Khách chọn tiêu chí muốn tự đánh giá; tiêu chí không chọn thì bỏ qua.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F81
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F82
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
    return modal.confirm({ title, content: 'Mức đánh giá và ý kiến đã nhập ở mục này sẽ bị xóa.', okText: 'Bỏ mục này', cancelText: 'Giữ lại', onOk: apply })
  }

  return (
    <Section title="Kết quả tự đánh giá sơ bộ" icon={<FileDoneOutlined />}
      description="Chọn những mục bạn muốn tự đánh giá. Không bắt buộc; showroom sẽ kiểm tra lại khi xem xe trực tiếp.">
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
            <Rating place={item} form={form} disabled={disabled} />
          </li>
        ))}
        {added.map((place) => (
          <li key={place.id} className={styles.item}>
            <div className={styles.itemHead}>
              <h3>Tiêu chí khác</h3>
              <Button size="small" icon={<DeleteOutlined />} disabled={disabled} aria-label={`Xóa tiêu chí ${answers[place.name.id] || 'khác'}`}
                onClick={() => close(place, `Xóa tiêu chí "${answers[place.name.id] || 'khác'}"?`)}>Xóa</Button>
            </div>
            <FormField field={place.name} label="Tên tiêu chí" value={answers[place.name.id]} disabled={disabled}
              missing={missing.includes(place.name.id)} onChange={(id, value) => change({ [id]: value })} />
            <Rating place={place} form={form} disabled={disabled} />
          </li>
        ))}
      </ul>}
    </Section>
  )
}

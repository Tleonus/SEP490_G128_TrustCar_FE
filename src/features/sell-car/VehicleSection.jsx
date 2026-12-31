import { CarOutlined } from '@ant-design/icons'
import { Alert, Button, Modal } from 'antd'
import {
  answersLostByType, inputIdOf, isBlank, STOCK_FIELDS, stockChange, stockOptions, VEHICLE_TYPE, vehicleGroups,
} from './assessmentRules'
import ChoiceOrText from './ChoiceOrText'
import { FormField } from './DynamicField'
import { Section } from './SellCarCommon'
import { useVehicleOptions } from './useVehicleOptions'
import styles from './AssessmentForm.module.css'

const EARLIER = { model: 'make', variant: 'model' }

/**
 * Khách chọn loại xe trước, sau đó mới thấy các trường của loại xe đó. `part` là bước đang mở: thông tin chính
 * hoặc chi tiết thêm.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F75
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F88
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F77
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F79
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F80
 */
export default function VehicleSection({ part, fields, form, disabled }) {
  const { answers, missing, change } = form
  const [modal, dialogs] = Modal.useModal()
  const stock = useVehicleOptions()
  const typeField = fields.find(({ id }) => id === VEHICLE_TYPE)
  const chosen = !isBlank(answers[VEHICLE_TYPE])
  const { main, more } = vehicleGroups(fields, answers)
  const options = stockOptions(stock.items, answers)

  function changeType(type) {
    const lost = answersLostByType(fields, answers, type)
    const apply = () => change({ [VEHICLE_TYPE]: type, ...Object.fromEntries(lost.map((id) => [id, null])) }, lost.length ? fields.map(({ id }) => id) : [])
    if (!lost.length) return apply()
    return modal.confirm({
      title: 'Đổi loại xe?', content: 'Các ô thông tin xe đã nhập sẽ được xóa để bạn nhập lại. Phần tự đánh giá và ảnh vẫn giữ.',
      okText: 'Đổi loại xe', cancelText: 'Giữ nguyên', onOk: apply,
    })
  }

  function stockField(field) {
    const earlier = EARLIER[field.id]
    const blocked = earlier && isBlank(answers[earlier]) && isBlank(answers[field.id])
    const first = blocked && fields.find(({ id }) => id === earlier).label.toLowerCase()
    return (
      <ChoiceOrText id={inputIdOf(field)} field={field} value={answers[field.id]} invalid={missing.includes(field.id)}
        options={options[field.id]} loading={stock.loading} blocked={Boolean(blocked)} disabled={disabled}
        placeholder={blocked ? `Chọn ${first} trước` : `Chọn ${field.label.toLowerCase()}`}
        onChange={(value) => change(stockChange(stock.items, answers, field.id, value))} />
    )
  }

  const grid = (name, list) => (
    <div className={styles.grid} key={`${name}-${answers[VEHICLE_TYPE]}`}>
      {list.map((field) => (
        <FormField key={field.id} field={field} value={answers[field.id]} disabled={disabled} missing={missing.includes(field.id)}
          wide={field.config?.maxLength > 200} onChange={(id, value) => change({ [id]: value })}>
          {STOCK_FIELDS.includes(field.id) ? stockField(field) : undefined}
        </FormField>
      ))}
    </div>
  )

  if (part === 'more') {
    return <Section title="Chi tiết thêm" icon={<CarOutlined />} description="Không bắt buộc. Điền thêm giúp nhân viên đánh giá sát hơn.">{grid('more', more)}</Section>
  }
  return (
    <Section title="Thông tin xe" icon={<CarOutlined />}
      description={chosen ? 'Nhập theo giấy tờ xe và đồng hồ ODO.' : 'Chọn loại xe để hiện các thông tin cần điền.'}>
      {dialogs}
      <div className={styles.typePicker}>
        <FormField field={typeField} value={answers[VEHICLE_TYPE]} disabled={disabled} missing={missing.includes(VEHICLE_TYPE)}
          onChange={(_, type) => changeType(type)} />
      </div>
      {chosen && <>
        {stock.failed && <Alert className={styles.notice} showIcon type="info" title="Chưa tải được danh sách xe của showroom. Bạn có thể tự nhập."
          action={<Button size="small" onClick={stock.reload}>Tải lại</Button>} />}
        <h3 className={styles.groupTitle}>Thông tin chính</h3>
        {grid('main', main)}
      </>}
    </Section>
  )
}

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons'
import { Button, Modal } from 'antd'
import { freePlace, GROUP, hasContent, isOpen, placesOf } from './assessmentRules'
import { FormField } from './DynamicField'
import PhotoField from './PhotoField'
import { photoIdsOf, sendingTo } from './photoRules'
import styles from './PhotoSection.module.css'

/**
 * Ảnh của bộ phận khách tự đặt tên, thêm dần từng bộ phận.
 *
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F84
 * @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F85
 */
export default function OtherPhotos({ fields, form, uploads, assessmentId, disabled, touch }) {
  const { answers, opened, missing, change, setOpened } = form
  const [modal, dialogs] = Modal.useModal()
  const places = placesOf(fields, GROUP.PHOTO_OTHER)
  const waitingFor = (place) => uploads.pending.filter((item) => item.fieldId === place.photos.id)
  const shown = places.filter((place) => isOpen(place, answers, opened) || waitingFor(place).length > 0)
  const next = freePlace(places, answers, [...opened, ...shown.map(({ id }) => id)])

  function remove(place) {
    const { photos } = place
    const apply = () => {
      waitingFor(place).forEach((item) => uploads.dismiss(item.key))
      uploads.setError(photos.id, '')
      // Ảnh chỉ mất khỏi phiếu sau khi backend xóa xong, nên không xóa sẵn ở đây.
      change({ [place.name.id]: null, ...(place.note && { [place.note.id]: null }) }, [photos.id])
      photoIdsOf(answers, photos.id).forEach((id) => uploads.remove(photos.id, id))
      setOpened(place.id, false)
    }
    if (!hasContent(place, answers) && !waitingFor(place).length) return apply()
    return modal.confirm({
      title: `Xóa "${answers[place.name.id] || 'bộ phận khác'}"?`, content: 'Tên và ảnh của bộ phận này sẽ bị xóa khỏi phiếu.',
      okText: 'Xóa bộ phận', cancelText: 'Giữ lại', onOk: apply,
    })
  }

  if (!places.length) return null
  return (
    <>
      {dialogs}
      <h3 className={styles.groupTitle}>Ảnh bộ phận khác</h3>
      <p className={styles.groupNote}>Thêm ảnh những chỗ chưa có ở trên, ví dụ mâm xe, cốp hoặc vết xước.</p>
      {shown.length > 0 && <ul className={styles.cards}>
        {shown.map((place) => {
          const name = answers[place.name.id]
          return (
            <PhotoField key={place.id} field={{ ...place.photos, label: name?.trim() || 'Bộ phận khác' }} answers={answers} uploads={uploads}
              assessmentId={assessmentId} missing={missing.includes(place.photos.id)} disabled={disabled} touch={touch}
              note={place.note} onNote={(id, value) => change({ [id]: value })}
              action={<Button size="small" icon={<DeleteOutlined />} disabled={disabled || sendingTo(uploads.pending, place.photos.id)}
                aria-label={`Xóa bộ phận ${name || 'khác'}`} onClick={() => remove(place)}>Xóa bộ phận</Button>}>
              <FormField field={place.name} label="Tên bộ phận" value={name} disabled={disabled} missing={missing.includes(place.name.id)}
                onChange={(id, value) => change({ [id]: value })} />
            </PhotoField>
          )
        })}
      </ul>}
      <Button className={styles.addOther} type="dashed" size="large" icon={<PlusOutlined />} disabled={disabled || !next}
        onClick={() => setOpened(next.id, true)}>
        {next ? 'Thêm ảnh bộ phận khác' : `Đã thêm đủ ${places.length} bộ phận khác`}
      </Button>
    </>
  )
}

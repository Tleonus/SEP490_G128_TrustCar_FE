import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { CloseOutlined, PlusOutlined, TeamOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { ErrorState, LoadingState } from '../../components/common/StateBlock'
import {
  getAdminTestDriveSettings, getPublicTestDriveSettings, saveTestDriveSettings,
} from '../../features/test-drive-settings/api/testDriveSettingsApi'
import { useAsyncResource } from '../../features/test-drive-settings/hooks/useAsyncResource'
import { getSettingsErrorMessage } from '../../features/test-drive-settings/utils/settingsErrors'
import {
  buildCapacityChanges, FIXED_SLOT_STARTS, maxGuestsPerDay, MAX_GUESTS_MAX, MAX_GUESTS_MIN, MAX_SLOTS, sortSlotTimes,
  validateMaxGuests, validateSlotTimes,
} from '../../features/test-drive-settings/utils/testDriveCapacity'
import { useAuthStore } from '../../store/useAuthStore'
import { ROLES } from '../../constants/roles'
import { hasAnyRole } from '../../utils/roles'
import { Field, SectionHeading } from './AdminSettingsFields'
import styles from './AdminBaseSettingsPage.module.css'

/** Giờ tiếp theo đề xuất khi thêm khung: khung cuối + 2 giờ (không quá 20:00). */
const nextSlot = (list) => {
  const last = list.at(-1)
  if (!last) return '08:00'
  const m = Math.min(20 * 60, Number(last.slice(0, 2)) * 60 + Number(last.slice(3)) + 120)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/**
 * Mục "Quy tắc lái thử": số khách tối đa mỗi khung và các khung giờ. Không có nút lưu riêng:
 * trang cha gọi `save()` / `reset()` qua ref khi bấm "Lưu cấu hình" / "Hủy thay đổi" ở đầu trang,
 * và nhận trạng thái qua `onStateChange({ dirty, valid })`.
 */
const AdminTestDriveSettingsSection = forwardRef(function AdminTestDriveSettingsSection({ onStateChange }, ref) {
  const isAdmin = useAuthStore((state) => hasAnyRole(state.user, [ROLES.MANAGER]))
  const [reloadKey, setReloadKey] = useState(0)
  const remote = useAsyncResource(isAdmin ? getAdminTestDriveSettings : getPublicTestDriveSettings, `settings|${reloadKey}`)
  const [form, setForm] = useState(null)
  const [saved, setSaved] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!remote.data) return
    const data = { ...remote.data, slotTimes: remote.data.slotTimes ?? FIXED_SLOT_STARTS }
    setForm(data)
    setSaved(data)
  }, [remote.data])

  const validationError = form ? validateMaxGuests(form.maxGuestsPerSlot) ?? validateSlotTimes(form.slotTimes) : null
  const isDirty = Boolean(form && saved) && JSON.stringify(form) !== JSON.stringify(saved)

  useEffect(() => {
    onStateChange?.({ dirty: isAdmin && isDirty, valid: !validationError })
  }, [isAdmin, isDirty, validationError, onStateChange])

  useImperativeHandle(ref, () => ({
    async save() {
      if (!isAdmin || !isDirty) return
      setError('')
      try {
        const next = await saveTestDriveSettings(buildCapacityChanges(form, saved))
        const data = { ...next, slotTimes: next.slotTimes ?? FIXED_SLOT_STARTS }
        setForm(data)
        setSaved(data)
      } catch (err) {
        const message = getSettingsErrorMessage(err, 'Không thể lưu quy tắc lái thử. Hãy thử lại.')
        setError(message)
        throw new Error(message, { cause: err })
      }
    },
    reset() {
      setForm(saved)
      setError('')
    },
  }), [isAdmin, isDirty, form, saved])

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
    setError('')
  }
  const setSlot = (i, value) => update('slotTimes', form.slotTimes.map((t, k) => (k === i ? value : t)))

  const heading = (
    <SectionHeading
      headingId="test-drive-heading"
      icon={<ThunderboltOutlined />}
      eyebrow="04 · QUY TẮC LÁI THỬ"
      title="Khung giờ và số khách tối đa"
      description="Các giờ bắt đầu lái thử trong ngày và số lượt đặt cùng lúc mỗi khung. Mỗi khung luôn chừa lại 1 nhân viên ở showroom (khi có từ 2 người đi làm). Thay đổi chỉ áp dụng cho lượt đặt mới, lịch đã đặt giữ nguyên."
    />
  )

  let body
  if (remote.error) {
    body = <ErrorState message={getSettingsErrorMessage(remote.error)} onRetry={() => setReloadKey((key) => key + 1)} />
  } else if (!form) {
    body = <LoadingState text="Đang tải cấu hình lái thử..." />
  } else {
    body = (
      <>
        <div className={styles.testDriveGrid}>
          <div className={styles.testDriveFields}>
            <Field label="Tối đa mỗi khung giờ" htmlFor="test-drive-capacity" hint={`Từ ${MAX_GUESTS_MIN} đến ${MAX_GUESTS_MAX} khách (lượt đặt). Thực tế còn bị giới hạn bởi số nhân viên đi làm trừ 1 người ở lại showroom.`}>
              <div className={`${styles.inputWithIcon} ${styles.inputWithSuffix}`}>
                <TeamOutlined aria-hidden="true" />
                <input id="test-drive-capacity" className={styles.input} type="number" min={MAX_GUESTS_MIN} max={MAX_GUESTS_MAX} value={form.maxGuestsPerSlot ?? ''} disabled={!isAdmin} onChange={(event) => update('maxGuestsPerSlot', Number(event.target.value))} />
                <span className={styles.inputSuffix}>khách</span>
              </div>
            </Field>
            <Field label="Khung giờ lái thử" htmlFor="slot-0" hint="Giờ bắt đầu mỗi lượt (giờ Việt Nam). Mỗi lượt dài 90 phút nên các khung phải cách nhau ít nhất 90 phút.">
              <div className={styles.slotEditor}>
                {form.slotTimes.map((time, i) => (
                  <span key={i} className={styles.slotItem}>
                    <input
                      id={`slot-${i}`}
                      type="time"
                      className={styles.input}
                      value={time}
                      disabled={!isAdmin}
                      aria-label={`Khung giờ ${i + 1}`}
                      onChange={(event) => setSlot(i, event.target.value)}
                      onBlur={() => update('slotTimes', sortSlotTimes(form.slotTimes))}
                    />
                    {isAdmin && form.slotTimes.length > 1 && (
                      <button type="button" className={styles.slotRemove} aria-label={`Xóa khung ${time}`} onClick={() => update('slotTimes', form.slotTimes.filter((_, k) => k !== i))}>
                        <CloseOutlined />
                      </button>
                    )}
                  </span>
                ))}
                {isAdmin && form.slotTimes.length < MAX_SLOTS && (
                  <button type="button" className={styles.secondaryButton} onClick={() => update('slotTimes', sortSlotTimes([...form.slotTimes, nextSlot(form.slotTimes)]))}>
                    <PlusOutlined aria-hidden="true" /> Thêm khung
                  </button>
                )}
              </div>
            </Field>
          </div>
          <aside className={styles.preview} aria-label="Khung giờ lái thử">
            <div className={styles.previewTopline}><span>Các khung lái thử</span></div>
            <div className={styles.previewStats}>
              <div><span>Số khung mỗi ngày</span><b>{form.slotTimes.length} khung</b></div>
              <div><span>Tối đa/ngày</span><b>{maxGuestsPerDay(form.maxGuestsPerSlot, form.slotTimes)} khách</b></div>
            </div>
            <div className={styles.slotList}>{form.slotTimes.map((slot) => <span key={slot}>{slot}</span>)}</div>
          </aside>
        </div>

        <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {validationError && isAdmin && <div className={`${styles.alert} ${styles.errorAlert}`} role="alert"><span>{validationError}</span></div>}
          {error && <div className={`${styles.alert} ${styles.errorAlert}`} role="alert"><span>{error}</span></div>}
        </div>
        {!isAdmin && <p className={styles.fieldHint} style={{ marginTop: 16 }}>Chỉ Quản lý được sửa cấu hình này.</p>}
      </>
    )
  }

  return (
    <div className={styles.layout} style={{ marginTop: 20 }}>
      <section className={`${styles.card} ${styles.testDriveCard}`} aria-labelledby="test-drive-heading">
        <div className={styles.testDriveHeader}>{heading}</div>
        {body}
      </section>
    </div>
  )
})

export default AdminTestDriveSettingsSection

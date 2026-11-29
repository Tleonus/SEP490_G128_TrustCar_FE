import styles from '../styles/VehicleIntake.module.css';
import Icon from './VehicleIntakeIcon.jsx';
import { BODY_TYPE_OPTIONS } from '../constants/vehicleIntakeConstants.js';

export default function VehicleIntakeSummary({ car, notes, onNotesChange, isSaving, opensInspection, attachmentCount = 0 }) {
  const bodyTypeLabel = BODY_TYPE_OPTIONS.find((option) => option.value === car.bodyType)?.label;
  const seats = String(car.numberOfSeats ?? '').trim();
  const exteriorColor = String(car.exteriorColor ?? '').trim();
  const appearance = [bodyTypeLabel, seats && `${seats} chỗ`, exteriorColor].filter(Boolean).join(' · ');
  return (
                <section className={styles["review-card"]}>
                  <div className={styles["review-top"]}>
                    <div>
                      <span className={styles["section-kicker"]}>TÓM TẮT TRƯỚC KHI LƯU</span>
                      <h3>Kiểm tra lại hồ sơ</h3>
                    </div>
                    <span className={[styles["status-pill"], styles["record"]].join(' ')}>Quản lý nội bộ</span>
                  </div>
                  <div className={styles["review-rows"]}>
                    <div><span>Hồ sơ định danh</span><strong>{car.brand && car.model ? `${car.brand} ${car.model}` : 'Chưa nhập'}</strong></div>
                    <div><span>Kiểu dáng & màu</span><strong>{appearance || 'Chưa nhập'}</strong></div>
                    <div><span>Biển số</span><strong>{car.licensePlate || '—'}</strong></div>
                    <div><span>Hồ sơ đính kèm</span><strong>{attachmentCount > 0 ? `${attachmentCount} tệp` : 'Chưa đính kèm'}</strong></div>
                  </div>
                  <label className={styles["notes-field"]} htmlFor="intake-notes">
                    <span className={styles["field-label"]}>Ghi chú hồ sơ <span className={styles["optional-label"]}>Tuỳ chọn</span></span>
                    <textarea id="intake-notes" rows={3} value={notes} onChange={(event) => onNotesChange(event.target.value)} />
                  </label>
                  <button type="submit" className={styles["primary-button"]} disabled={isSaving}>
                    <Icon name="save" size={18} />
                    {isSaving ? 'Đang lưu hồ sơ...' : opensInspection ? 'Lưu và xem hồ sơ kiểm định' : 'Lưu hồ sơ xe'}
                    <Icon name="arrow" size={18} />
                  </button>
                </section>
  );
}

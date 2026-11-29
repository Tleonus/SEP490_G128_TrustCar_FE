import { useState } from 'react';
import VehicleDetailsForm from '../components/VehicleDetailsForm.jsx';
import VehicleIntakeSummary from '../components/VehicleIntakeSummary.jsx';
import Icon from '../components/VehicleIntakeIcon.jsx';
import { initialVehicleIntake } from '../constants/vehicleIntakeConstants.js';
import { validateVehicleIntake } from '../utils/vehicleIntakeValidation.js';
import { saveVehicleIntake } from '../api/vehicleIntakeApi.js';
import styles from '../styles/VehicleIntake.module.css';

export default function VehicleIntakePage({ onSave = saveVehicleIntake, onSaved }) {
  const [car, setCar] = useState(() => ({ ...initialVehicleIntake }));
  const [notes, setNotes] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [images, setImages] = useState([]);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleCarChange = (event) => {
    const { name, value } = event.target;
    setCar((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setNotice(null);
  };

  const handleOwnershipChange = (ownership) => {
    setCar((current) => ({ ...current, ownership }));
    setNotice(null);
  };

  const handleNotesChange = (value) => {
    setNotes(value);
    setNotice(null);
  };

  const handleAddAttachments = (files) => {
    setAttachments((current) => [...current, ...files]);
    setNotice(null);
  };

  const handleRemoveAttachment = (index) => {
    setAttachments((current) => current.filter((_, i) => i !== index));
    setNotice(null);
  };

  const handleImagesChange = (nextImages) => {
    setImages(nextImages);
    setNotice(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    setNotice(null);
    const nextErrors = validateVehicleIntake(car);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice({ type: 'error', text: 'Vui lòng kiểm tra các trường đang được đánh dấu.' });
      return;
    }

    const payload = { ...car, notes: notes.trim() };
    setIsSaving(true);
    try {
      const result = await onSave(payload);
      const vehicleCode = result?.car?.vehicleCode;
      if (onSaved) {
        const carId = result?.carId || result?.car?._id || result?.car?.id;
        if (!carId) throw new Error('Thiếu mã định danh xe.');
        onSaved(carId);
        return;
      }
      setNotice({
        type: 'success',
        text: vehicleCode
          ? `Đã lưu hồ sơ xe (${vehicleCode}).`
          : 'Đã lưu hồ sơ xe.',
      });
    } catch (error) {
      setNotice({
        type: 'error',
        text: error?.userMessage || 'Chưa lưu được hồ sơ. Vui lòng kiểm tra kết nối và thử lại.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles["page"]}>
      <div className={styles["content-wrap"]}>
          <section className={styles["page-heading"]}>
            <div>
              <h1>Nhập xe vào kho</h1>
              <p>Xe đã lưu sẽ xuất hiện trong danh sách kiểm định.</p>
            </div>
          </section>

          {notice && <div className={[styles.notice, styles[notice.type]].join(' ')} role="status"><Icon name={notice.type === 'success' ? 'check' : 'info'} size={18} /><span>{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Đóng thông báo"><Icon name="close" size={16} /></button></div>}
        <form onSubmit={handleSubmit} noValidate>
          <div className={styles["workspace-grid"]}>
            <VehicleDetailsForm
              car={car}
              errors={errors}
              onChange={handleCarChange}
              onOwnershipChange={handleOwnershipChange}
              attachments={attachments}
              onAddFiles={handleAddAttachments}
              onRemoveFile={handleRemoveAttachment}
              images={images}
              onImagesChange={handleImagesChange}
            />
            <div className={styles["right-column"]}>
              <VehicleIntakeSummary
                car={car}
                notes={notes}
                onNotesChange={handleNotesChange}
                isSaving={isSaving}
                opensInspection={Boolean(onSaved)}
                attachmentCount={attachments.length}
              />
            </div>
          </div>
        </form>
          <footer className={styles["page-footer"]}><span>TrustCar Operations System</span><span>Hỗ trợ: support@trustcar.vn</span></footer>
      </div>
    </div>
  );
}

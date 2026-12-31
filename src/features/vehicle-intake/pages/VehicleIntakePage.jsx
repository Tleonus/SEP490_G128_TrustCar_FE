import { useState } from 'react';
import VehicleDetailsForm from '../components/VehicleDetailsForm.jsx';
import VehicleIntakeSummary from '../components/VehicleIntakeSummary.jsx';
import Icon from '../components/VehicleIntakeIcon.jsx';
import { initialVehicleIntake } from '../constants/vehicleIntakeConstants.js';
import { validateVehicleIntake } from '../utils/vehicleIntakeValidation.js';
import { saveVehicleIntake } from '../api/vehicleIntakeApi.js';
import { uploadIntakeImages } from '../utils/intakeImages.js';
import { uploadCarImages } from '../../car-images/api/carImageApi.js';
import { carImageErrorMessage } from '../../car-images/utils/carImageErrors.js';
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
      const carId = result?.carId || result?.car?._id || result?.car?.id;
      if (!carId && (onSaved || images.length > 0)) throw new Error('Thiếu mã định danh xe.');

      const { remaining, error: imageError } = await uploadIntakeImages(carId, images, uploadCarImages);
      const sent = images.filter((image) => !remaining.includes(image));
      sent.forEach((image) => URL.revokeObjectURL(image.url));
      // So theo tệp, vì người dùng có thể thêm ảnh hoặc đổi sao trong lúc đang gửi.
      setImages((current) => current.filter((image) => !sent.some(({ file }) => file === image.file)));
      if (imageError) {
        setNotice({
          type: 'error',
          text: `Đã lưu hồ sơ xe, nhưng còn ${remaining.length} ảnh chưa tải lên được. ${carImageErrorMessage(imageError, 'Hệ thống chưa nhận ảnh.')} Bấm lưu lần nữa để gửi lại các ảnh này.`,
        });
        return;
      }

      if (onSaved) {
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

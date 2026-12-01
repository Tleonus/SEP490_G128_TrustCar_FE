/**
 * Trang sửa thông tin xe - với card info đẹp mắt
 * Cho phép sửa: giá bán, giá sàn, số km, màu ngoại/nội thất, kiểu dáng, nhiên liệu,
 *                hộp số, số chỗ ngồi, năm sản xuất, ghi chú nội bộ
 * KHÔNG cho sửa: VIN, biển số, hãng xe, dòng xe, mã xe, hình thức đăng ký (hiển thị read-only)
 */

import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { App, Button, Input, InputNumber, Select, Spin, Upload, Modal } from 'antd'
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  CarOutlined,
  CheckCircleOutlined,
  DashboardOutlined,
  DeleteOutlined,
  FireOutlined,
  PictureOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
  StarOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  ToolOutlined,
} from '@ant-design/icons'
import api from '../../services/api'
import { ADMIN_PATHS } from '../../router/paths'
import { getCarTitle } from '../../utils/car'
import styles from './EditCarPage.module.css'

const { TextArea } = Input

const BODY_TYPE_OPTIONS = [
  { value: 'SEDAN', label: 'Sedan' },
  { value: 'SUV', label: 'SUV' },
  { value: 'HATCHBACK', label: 'Hatchback' },
  { value: 'COUPE', label: 'Coupe' },
  { value: 'CONVERTIBLE', label: 'Convertible' },
  { value: 'WAGON', label: 'Wagon' },
  { value: 'VAN', label: 'Van' },
  { value: 'TRUCK', label: 'Truck' },
  { value: 'MINIVAN', label: 'Minivan' },
]

const FUEL_TYPE_OPTIONS = [
  { value: 'GASOLINE', label: 'Xăng' },
  { value: 'DIESEL', label: 'Dầu diesel' },
  { value: 'ELECTRIC', label: 'Điện' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'PLUG_IN_HYBRID', label: 'Plug-in Hybrid' },
]

const TRANSMISSION_OPTIONS = [
  { value: 'AUTOMATIC', label: 'Số tự động' },
  { value: 'MANUAL', label: 'Số sàn' },
  { value: 'CVT', label: 'CVT' },
  { value: 'SEMI_AUTOMATIC', label: 'Bán tự động' },
]

const OWNERSHIP_LABEL = {
  PERSONAL: 'Cá nhân',
  COMPANY: 'Công ty / Doanh nghiệp',
}

export default function EditCarPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message, notification } = App.useApp()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deletingImageId, setDeletingImageId] = useState(null)
  const [car, setCar] = useState(null)
  const [form, setForm] = useState({
    price: '',
    floorPrice: '',
    year: '',
    mileage: '',
    exteriorColor: '',
    interiorColor: '',
    bodyType: '',
    fuelType: '',
    transmission: '',
    seats: '',
    internalNotes: '',
  })

  useEffect(() => {
    async function loadCar() {
      try {
        const { data } = await api.get(`/manage/cars/${id}`)
        const carData = data.data
        setCar(carData)
        setForm({
          price: carData.price || '',
          floorPrice: carData.floorPrice || carData.price || '',
          year: carData.year || '',
          mileage: carData.mileage || 0,
          exteriorColor: carData.specifications?.color || '',
          interiorColor: carData.specifications?.interiorColor || '',
          bodyType: carData.bodyType || '',
          fuelType: carData.specifications?.fuelType || '',
          transmission: carData.specifications?.transmission || '',
          seats: carData.specifications?.seats || '',
          internalNotes: carData.internalNotes || '',
        })
      } catch (err) {
        notification.error({
          message: 'Không tải được thông tin xe',
          description: err?.response?.data?.message || 'Xe không tồn tại hoặc bạn không có quyền xem.',
        })
        navigate(ADMIN_PATHS.inventory)
      } finally {
        setLoading(false)
      }
    }
    loadCar()
  }, [id, navigate, notification])

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSave() {
    if (saving) return

    // Validation
    if (!form.price || form.price <= 0) {
      message.error('Giá bán phải lớn hơn 0')
      return
    }
    if (!form.floorPrice || form.floorPrice <= 0) {
      message.error('Giá sàn phải lớn hơn 0')
      return
    }
    if (form.floorPrice > form.price) {
      message.error('Giá sàn không được lớn hơn giá bán')
      return
    }
    if (form.year && (form.year < 1900 || form.year > new Date().getFullYear() + 1)) {
      message.error('Năm sản xuất không hợp lệ')
      return
    }

    setSaving(true)
    try {
      const payload = {
        price: Number(form.price),
        floorPrice: Number(form.floorPrice),
        year: form.year ? Number(form.year) : undefined,
        mileage: Number(form.mileage) || 0,
        bodyType: form.bodyType || undefined,
        internalNotes: form.internalNotes?.trim() || undefined,
        specifications: {
          ...car.specifications,
          color: form.exteriorColor?.trim() || undefined,
          interiorColor: form.interiorColor?.trim() || undefined,
          fuelType: form.fuelType || undefined,
          transmission: form.transmission || undefined,
          seats: form.seats ? Number(form.seats) : undefined,
        },
      }

      await api.put(`/manage/cars/${id}`, payload)

      notification.success({
        message: 'Đã lưu thay đổi',
        description: `Thông tin xe ${car.vehicleCode || getCarTitle(car)} đã được cập nhật.`,
        icon: <CheckCircleOutlined style={{ color: '#52c41a' }} />,
      })

      navigate(ADMIN_PATHS.inventory)
    } catch (err) {
      notification.error({
        message: 'Không lưu được thay đổi',
        description: err?.response?.data?.message || 'Vui lòng thử lại sau.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleUploadImage(file) {
    if (uploading) return false

    const isImage = file.type.startsWith('image/')
    if (!isImage) {
      message.error('Chỉ cho phép upload file ảnh!')
      return false
    }

    const isLt10M = file.size / 1024 / 1024 < 10
    if (!isLt10M) {
      message.error('Ảnh phải nhỏ hơn 10MB!')
      return false
    }

    setUploading(true)
    const formData = new FormData()
    formData.append('images', file)

    try {
      const { data } = await api.post(`/manage/cars/${id}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })

      message.success('Đã thêm ảnh mới')

      // Reload car data to get updated images
      const { data: carData } = await api.get(`/manage/cars/${id}`)
      setCar(carData.data)
    } catch (err) {
      message.error(err?.response?.data?.message || 'Không thể upload ảnh')
    } finally {
      setUploading(false)
    }

    return false // Prevent default upload behavior
  }

  async function handleDeleteImage(imageId) {
    Modal.confirm({
      title: 'Xóa ảnh này?',
      content: 'Ảnh sẽ bị xóa vĩnh viễn và không thể khôi phục.',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      async onOk() {
        setDeletingImageId(imageId)
        try {
          await api.delete(`/manage/cars/${id}/images/${imageId}`)
          message.success('Đã xóa ảnh')

          // Reload car data
          const { data: carData } = await api.get(`/manage/cars/${id}`)
          setCar(carData.data)
        } catch (err) {
          message.error(err?.response?.data?.message || 'Không thể xóa ảnh')
        } finally {
          setDeletingImageId(null)
        }
      },
    })
  }

  if (loading) {
    return (
      <div className={styles.loadingWrap}>
        <Spin size="large" />
        <p>Đang tải thông tin xe...</p>
      </div>
    )
  }

  if (!car) return null

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(ADMIN_PATHS.inventory)}
            className={styles.backBtn}
          >
            Quay lại Kho xe
          </Button>
          <div className={styles.headerContent}>
            <h1 className={styles.title}>Sửa thông tin xe</h1>
            <div className={styles.carInfo}>
              <span className={styles.carName}>{getCarTitle(car)}</span>
              <span className={styles.carCode}>{car.vehicleCode}</span>
            </div>
          </div>
        </header>

        <div className={styles.content}>
          {/* Phần Mã định danh xe - READ ONLY */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Mã định danh xe</h2>
            <p className={styles.sectionDesc}>Thông tin cố định, không thể chỉnh sửa</p>
            <div className={styles.infoGrid}>
              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <ThunderboltOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Mã định danh xe</span>
                  <span className={styles.infoValue}>{car.vehicleCode}</span>
                </div>
              </div>
              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <ToolOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>VIN</span>
                  <span className={styles.infoValue}>{car.vin || '—'}</span>
                </div>
              </div>
              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <CarOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Biển số</span>
                  <span className={styles.infoValue}>{car.licensePlate || '—'}</span>
                </div>
              </div>
              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <SettingOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Hình thức đăng ký</span>
                  <span className={styles.infoValue}>{OWNERSHIP_LABEL[car.ownership] || '—'}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Cấu hình & Hồ sơ chi tiết */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Cấu hình & Hồ sơ chi tiết</h2>
            <div className={styles.infoGrid}>
              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <CalendarOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Năm sản xuất</span>
                  <InputNumber
                    value={form.year}
                    onChange={(val) => handleChange('year', val)}
                    placeholder="2025"
                    min={1900}
                    max={new Date().getFullYear() + 1}
                    className={styles.infoInput}
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <DashboardOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Số km đã đi</span>
                  <InputNumber
                    value={form.mileage}
                    onChange={(val) => handleChange('mileage', val)}
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => value.replace(/,/g, '')}
                    placeholder="38,000 km"
                    addonAfter="km"
                    min={0}
                    className={styles.infoInput}
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <SettingOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Hộp số</span>
                  <Select
                    value={form.transmission || undefined}
                    onChange={(val) => handleChange('transmission', val)}
                    placeholder="Số tự động"
                    options={TRANSMISSION_OPTIONS}
                    className={styles.infoSelect}
                    allowClear
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <FireOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Nhiên liệu</span>
                  <Select
                    value={form.fuelType || undefined}
                    onChange={(val) => handleChange('fuelType', val)}
                    placeholder="Xăng"
                    options={FUEL_TYPE_OPTIONS}
                    className={styles.infoSelect}
                    allowClear
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <CarOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Kiểu dáng</span>
                  <Select
                    value={form.bodyType || undefined}
                    onChange={(val) => handleChange('bodyType', val)}
                    placeholder="SUV"
                    options={BODY_TYPE_OPTIONS}
                    className={styles.infoSelect}
                    allowClear
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <TeamOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Số chỗ ngồi</span>
                  <InputNumber
                    value={form.seats}
                    onChange={(val) => handleChange('seats', val)}
                    placeholder="7 chỗ"
                    min={2}
                    max={50}
                    className={styles.infoInput}
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <StarOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Màu ngoại thất</span>
                  <Input
                    value={form.exteriorColor}
                    onChange={(e) => handleChange('exteriorColor', e.target.value)}
                    placeholder="Đỏ"
                    className={styles.infoInput}
                  />
                </div>
              </div>

              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>
                  <StarOutlined />
                </div>
                <div className={styles.infoContent}>
                  <span className={styles.infoLabel}>Màu nội thất</span>
                  <Input
                    value={form.interiorColor}
                    onChange={(e) => handleChange('interiorColor', e.target.value)}
                    placeholder="Đen"
                    className={styles.infoInput}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Giá bán */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Giá bán</h2>
            <div className={styles.priceGrid}>
              <div className={styles.priceField}>
                <label className={styles.label}>
                  Giá niêm yết <span className={styles.required}>*</span>
                </label>
                <InputNumber
                  value={form.price}
                  onChange={(val) => handleChange('price', val)}
                  formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={(value) => value.replace(/,/g, '')}
                  placeholder="850,000,000"
                  addonAfter="VNĐ"
                  min={0}
                  className={styles.priceInput}
                  size="large"
                />
                <span className={styles.hint}>Giá hiển thị công khai cho khách hàng</span>
              </div>

              <div className={styles.priceField}>
                <label className={styles.label}>
                  Giá sàn <span className={styles.required}>*</span>
                </label>
                <InputNumber
                  value={form.floorPrice}
                  onChange={(val) => handleChange('floorPrice', val)}
                  formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={(value) => value.replace(/,/g, '')}
                  placeholder="810,000,000"
                  addonAfter="VNĐ"
                  min={0}
                  className={styles.priceInput}
                  size="large"
                />
                <span className={styles.hint}>Giá tối thiểu được phép bán</span>
              </div>
            </div>
          </section>

          {/* Quản lý ảnh xe */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <PictureOutlined /> Quản lý ảnh xe
            </h2>
            <p className={styles.sectionDesc}>
              Thêm hoặc xóa ảnh xe. Ảnh đầu tiên sẽ là ảnh đại diện.
            </p>

            <div className={styles.imageGrid}>
              {car.images?.map((image, index) => (
                <div key={image._id || index} className={styles.imageItem}>
                  <img src={image.url} alt={`Xe ${index + 1}`} className={styles.carImage} />
                  {index === 0 && <div className={styles.primaryBadge}>Ảnh chính</div>}
                  <Button
                    type="primary"
                    danger
                    icon={<DeleteOutlined />}
                    size="small"
                    className={styles.deleteImageBtn}
                    loading={deletingImageId === image._id}
                    onClick={() => handleDeleteImage(image._id)}
                  >
                    Xóa
                  </Button>
                </div>
              ))}

              <Upload
                beforeUpload={handleUploadImage}
                showUploadList={false}
                accept="image/*"
                disabled={uploading}
              >
                <div className={styles.uploadBox}>
                  {uploading ? <Spin /> : <PlusOutlined />}
                  <div className={styles.uploadText}>
                    {uploading ? 'Đang tải...' : 'Thêm ảnh'}
                  </div>
                </div>
              </Upload>
            </div>
          </section>

          {/* Ghi chú nội bộ */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Ghi chú nội bộ</h2>
            <TextArea
              value={form.internalNotes}
              onChange={(e) => handleChange('internalNotes', e.target.value)}
              placeholder="Ghi chú dành cho nội bộ (không hiển thị công khai)"
              rows={4}
              maxLength={2000}
              showCount
              className={styles.textarea}
            />
          </section>

          <div className={styles.actions}>
            <Button size="large" onClick={() => navigate(ADMIN_PATHS.inventory)}>
              Hủy
            </Button>
            <Button type="primary" size="large" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
              Lưu thay đổi
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

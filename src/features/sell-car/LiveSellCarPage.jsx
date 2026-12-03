import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Button, ConfigProvider, Image, Input, InputNumber, Modal, Radio, Select, Skeleton, Tag } from 'antd'
import {
  ArrowLeftOutlined, ArrowRightOutlined, CalculatorOutlined, CameraOutlined, CarOutlined,
  CheckOutlined, ClockCircleOutlined, EditOutlined, FileDoneOutlined, HistoryOutlined, PhoneOutlined, PlusOutlined,
  ReloadOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons'
import showroomPhoto from './showroom.webp'
import trustCarLogo from '../../assets/logo-transparent.png'
import { useAuthStore } from '../../store/useAuthStore'
import { useThemeStore } from '../../store/useThemeStore'
import { useContactInfo } from '../../config/contactInfo'
import { Field, Section, Timestamp } from './SellCarCommon'
import { liveValuationApi } from './liveValuationApi'
import styles from './SellCar.module.css'
import live from './LiveSellCar.module.css'

const steps = ['Kiểm định xe', 'Xem giá tham khảo', 'Liên hệ showroom']
const noEvidence = []
const number = new Intl.NumberFormat('vi-VN')
const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
const statusText = {
  PRELIMINARY_ELIGIBLE: 'Đạt sơ bộ',
  PRELIMINARY_INELIGIBLE: 'Chưa đạt sơ bộ',
  NEEDS_INFORMATION: 'Cần bổ sung thông tin',
}
const resultText = {
  ASSESSMENT_STATUS_NOT_ALLOWED: 'Kết quả kiểm định hiện chưa đủ điều kiện để xem giá. Showroom có thể hỗ trợ kiểm tra trực tiếp.',
  VALUATION_CONDITION_RESTART_REQUIRED: 'Lượt định giá này dùng chính sách cũ. Hãy tạo lượt mới với thông tin xe hiện có.',
  VALUATION_ATTEMPT_RESTART_REQUIRED: 'Loại giá hoặc chính sách đã thay đổi. Hãy tạo lượt mới với thông tin xe hiện có.',
  PURCHASE_QUOTE_UNAVAILABLE: 'TrustCar chưa thể đưa ra giá thu mua cho xe này. Bạn có thể liên hệ showroom để được hỗ trợ.',
  VALUATION_INPUT_REQUIRED: 'Vui lòng bổ sung các mục được yêu cầu.',
  INSUFFICIENT_PRICING_DATA: 'Chưa đủ mẫu khớp với thông tin đã nhập. Kiểm tra dòng xe, năm và số km. Bạn có thể để trống phiên bản nếu chưa rõ.',
  VALUATION_PRICING_UNAVAILABLE: 'Hiện chưa thể đối chiếu nguồn giá. Thông tin của bạn vẫn được giữ lại.',
  VALUATION_ANALYSIS_UNAVAILABLE: 'Dịch vụ phân tích giá hiện chưa sẵn sàng. Bạn có thể thử lại sau.',
  VALUATION_POLICY_UNAVAILABLE: 'Showroom chưa cấu hình chính sách định giá cho phiên bản này.',
  VALUATION_UNAVAILABLE: 'Hiện chưa thể tính giá. Bạn có thể thử lại hoặc liên hệ showroom.',
}

const SALE_REFERENCE = 'SALE_REFERENCE'
const PURCHASE_REFERENCE = 'PURCHASE_REFERENCE'
const priceTypeOf = value => value?.priceType === PURCHASE_REFERENCE ? PURCHASE_REFERENCE : SALE_REFERENCE
const needsNewAttempt = reason => reason === 'VALUATION_CONDITION_RESTART_REQUIRED' || reason === 'VALUATION_ATTEMPT_RESTART_REQUIRED'
function errorText(error) {
  return error?.response?.data?.message || 'Không thể kết nối dịch vụ. Thông tin đang nhập vẫn được giữ lại.'
}

function safeStorage(method, key, value) {
  try {
    if (method === 'get') return window.sessionStorage.getItem(key)
    if (method === 'remove') return window.sessionStorage.removeItem(key)
    window.sessionStorage.setItem(key, value)
  } catch { /* Session storage can be unavailable in private browsing. */ }
  return null
}

function idForAttempt() {
  return globalThis.crypto?.randomUUID?.() || `attempt-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function Steps({ step, eligible, hasAssessment, waiting, onSelect }) {
  const available = [true, eligible, hasAssessment]
  return (
    <nav className={`${styles.steps} ${live.steps}`} aria-label="Các bước bán xe">
      <ol>
        {steps.map((label, index) => (
          <li key={label}>
            <button type="button" aria-current={step === index ? 'step' : undefined}
              disabled={!available[index] || waiting} onClick={() => onSelect(index)}>
              <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function SavedEvidenceThumbnail({ assessmentId, evidenceId }) {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let url
    liveValuationApi.readEvidence(assessmentId, evidenceId, { signal: controller.signal }).then(blob => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setPreview({ url })
    }).catch(() => {
      if (!controller.signal.aborted) setPreview({ failed: true })
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [assessmentId, evidenceId])

  if (preview?.url) return <Image src={preview.url} alt="Ảnh xe trong hồ sơ" width="100%" />
  return <span className={live.previewState} role="status">
    {preview?.failed ? 'Chưa mở được ảnh' : 'Đang mở ảnh…'}
  </span>
}

function EvidencePreview({ assessmentId, ids, localPreviews }) {
  const localById = new Map(localPreviews.filter(item => item.id).map(item => [item.id, item.url]))
  const pending = localPreviews.filter(item => !item.id)
  if (!ids.length && !pending.length) return null
  return <Image.PreviewGroup>
    <div className={`${styles.galleryGrid} ${live.previewGrid}`}>
      {ids.map(id => {
        const url = localById.get(id)
        if (url) return <Image key={id} src={url} alt="Ảnh xe trong hồ sơ" width="100%" />
        return assessmentId && <SavedEvidenceThumbnail key={`${assessmentId}:${id}`} assessmentId={assessmentId} evidenceId={id} />
      })}
      {pending.map(({ url }) => <Image key={url} src={url} alt="Ảnh xe đang tải lên" width="100%" />)}
    </div>
  </Image.PreviewGroup>
}

function EvidenceField({ field, inputId, value, disabled, uploading, error, onUpload, storedCount, assessmentId }) {
  const [localError, setLocalError] = useState('')
  const [localPreviews, setLocalPreviews] = useState([])
  const previewUrls = useRef(new Set())
  const fieldError = localError || error
  const invalidProps = fieldError ? { 'aria-invalid': true, 'aria-describedby': `${inputId}-error` } : {}
  const maxCount = field.config?.maxCount || 1

  useEffect(() => {
    const urls = previewUrls.current
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  async function choose(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    setLocalError('')
    if (!files.length) return
    if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setLocalError('Chọn ảnh JPG, PNG hoặc WebP không quá 5 MB mỗi ảnh.')
      return
    }
    if (storedCount + files.length > maxCount) {
      setLocalError(`Mục này nhận tối đa ${maxCount} ảnh.`)
      return
    }
    const urls = files.map(file => {
      const url = URL.createObjectURL(file)
      previewUrls.current.add(url)
      return url
    })
    setLocalPreviews(current => [...current, ...urls.map(url => ({ url }))])
    const uploadedIds = await onUpload(field, files)
    if (!previewUrls.current.has(urls[0])) return
    const uploads = new Map(urls.map((url, index) => [url, uploadedIds[index]]))
    for (const [url, id] of uploads) {
      if (!id) {
        URL.revokeObjectURL(url)
        previewUrls.current.delete(url)
      }
    }
    setLocalPreviews(current => current.flatMap(item => {
      if (!uploads.has(item.url)) return [item]
      const id = uploads.get(item.url)
      return id ? [{ ...item, id }] : []
    }))
  }

  return (
    <Field id={inputId} label={field.label} required={field.required} error={fieldError}>
      <div className={styles.photoField}>
        <div className={`${styles.upload} ${live.uploadBox}`} data-filled={storedCount > 0}
          data-invalid={Boolean(fieldError)} data-disabled={disabled || uploading}>
          <input id={inputId} {...invalidProps} type="file" accept="image/jpeg,image/png,image/webp"
            multiple={maxCount > 1} onChange={choose} disabled={disabled || uploading}
            aria-label={`Tải ảnh ${field.label}`} />
          <label htmlFor={inputId} className={styles.uploadTarget}>
            <span className={`${styles.uploadPrompt} ${live.uploadPrompt}`}>
              <CameraOutlined aria-hidden="true" />
              <span>{uploading ? 'Đang tải ảnh…' : storedCount ? 'Thêm ảnh' : 'Chọn ảnh'}</span>
            </span>
          </label>
        </div>
        <small className={styles.photoName} role="status">
          {uploading ? 'Đang lưu ảnh vào hồ sơ…' : storedCount ? `Đã tải ${storedCount} ảnh` : 'JPG, PNG hoặc WebP · Tối đa 5 MB mỗi ảnh'}
        </small>
        <EvidencePreview assessmentId={assessmentId} ids={Array.isArray(value) ? value : noEvidence} localPreviews={localPreviews} />
      </div>
    </Field>
  )
}

function DynamicField({ field, value, disabled, uploading, error, onChange, onUpload, storedCount = 0, assessmentId }) {
  const inputId = `live-sell-${field.id}`
  if (field.type === 'IMAGE') {
    return <EvidenceField field={field} inputId={inputId} value={value} disabled={disabled} uploading={uploading}
      error={error} onUpload={onUpload} storedCount={storedCount} assessmentId={assessmentId} />
  }
  const invalidProps = error ? { 'aria-invalid': true, 'aria-describedby': `${inputId}-error` } : {}

  let control
  if (field.type === 'SINGLE_CHOICE') {
    control = <Radio.Group id={inputId} {...invalidProps} aria-label={field.label} value={value ?? undefined} disabled={disabled}
      options={(field.config?.options || []).map(option => ({ value: option.id, label: option.label }))}
      onChange={event => onChange(field.id, event.target.value)} />
  } else if (field.type === 'NUMBER') {
    control = <InputNumber id={inputId} {...invalidProps} size="large" className={styles.fullWidth} value={value ?? null}
      min={field.config?.min} max={field.config?.max} step={1}
      precision={field.config?.integer ? 0 : undefined} disabled={disabled} addonAfter={field.config?.unit}
      onChange={next => onChange(field.id, next)} />
  } else {
    control = <Input id={inputId} {...invalidProps} size="large" value={value ?? ''} maxLength={field.config?.maxLength}
      disabled={disabled} onChange={event => onChange(field.id, event.target.value)} />
  }

  return <Field id={inputId} label={field.label} required={field.required} error={error}>{control}</Field>
}

function AssessmentSummary({ assessment, template, waiting, loadingPrice, onPrice, onContact }) {
  const result = assessment?.assessment
  const eligible = result?.status === 'PRELIMINARY_ELIGIBLE'
  const byId = new Map((template?.criteria || []).map(item => [item.id, item.label]))
  const onsite = (result?.inPersonCriterionIds || []).map(id => byId.get(id) || id)
  const excluded = (result?.excludedByCriterionIds || []).map(id => byId.get(id) || id)
  return (
    <div className={styles.stack}>
      <Section title="Kết quả kiểm định sơ bộ" icon={<SafetyCertificateOutlined />} className={styles.resultPanel}>
        <div className={styles.resultMeta}>
          <Tag color={eligible ? 'green' : 'default'}>{statusText[result?.status] || 'Chưa có kết quả'}</Tag>
          <span>Mẫu {assessment.revision}{assessment.submittedAt ? <> · <Timestamp value={assessment.submittedAt} /></> : null}</span>
        </div>
        <dl className={styles.metrics}>
          <div><dt>Tỷ lệ đạt</dt><dd>{result?.score == null ? 'Chưa đủ dữ liệu' : `${Math.round(result.score * 100)}%`}</dd></div>
          <div><dt>Độ đầy đủ</dt><dd>{result?.completeness == null ? 'Chưa đủ dữ liệu' : `${Math.round(result.completeness * 100)}%`}</dd></div>
        </dl>
        {excluded.length > 0 && <Alert className={styles.notice} showIcon type="warning" title="Cần showroom kiểm tra lại" description={excluded.join(' · ')} />}
        {onsite.length > 0 && <div className={styles.summaryBlock}><h3>Kiểm tra trực tiếp tại showroom</h3><ul className={styles.missingList}>{onsite.map(item => <li key={item}>{item}</li>)}</ul></div>}
        {result?.reasons?.includes('REQUIRED_CRITERIA_UNVERIFIED') && <p>Còn tiêu chí cần được xác minh trước khi định giá.</p>}
      </Section>
      {!eligible && <Alert showIcon type="info" title="Chưa thể mở định giá" description="Showroom cần kiểm tra hoặc bổ sung hồ sơ trước. Bạn vẫn có thể liên hệ trực tiếp." />}
      <div className={styles.actions}>
        <span />
        <div className={styles.endActions}>
          {onContact && <Button size="large" type={eligible ? 'default' : 'primary'} disabled={waiting}
            icon={<PhoneOutlined />} onClick={onContact}>Liên hệ showroom</Button>}
          {eligible && <Button size="large" type="primary" loading={loadingPrice} disabled={waiting && !loadingPrice}
            icon={<ArrowRightOutlined />} onClick={onPrice}>Xem giá tham khảo</Button>}
        </div>
      </div>
    </div>
  )
}

const pricingSources = {
  SHOWROOM_LISTING: { label: 'Kho xe TrustCar', unit: 'xe niêm yết' },
  COMPLETED_SALE: { label: 'Giao dịch TrustCar', unit: 'giao dịch đã chốt' },
  MARKET_ASKING: { label: 'Giá rao thị trường', unit: 'tin rao tham khảo' },
  NEW_CAR_REFERENCE: { label: 'Giá xe mới', unit: 'mẫu tham chiếu' },
}

function groupPriceSources(sources = []) {
  const counts = new Map()
  for (const { kind } of sources) {
    if (Object.hasOwn(pricingSources, kind)) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  }
  return counts
}

function PriceResult({ result, onEdit, onContact, onLater, waiting }) {
  const { minVnd, maxVnd } = result.range
  const range = minVnd === maxVnd ? number.format(minVnd) : `${number.format(minVnd)} – ${number.format(maxVnd)}`
  const when = new Date(result.asOf)
  const sources = groupPriceSources(result.sources)
  const method = result.method === 'COMPARABLE_VEHICLES'
    ? 'So sánh xe tương đương'
    : 'Khấu hao theo giá xe mới'

  return (
    <section className={live.estimate} aria-labelledby="sell-car-estimate-title">
      <div className={live.estimateHeading} aria-live="polite">
        <h2 id="sell-car-estimate-title">
          {priceTypeOf(result) === PURCHASE_REFERENCE ? 'Giá thu mua tham khảo từ TrustCar' : 'Giá bán tham khảo từ TrustCar'}
        </h2>
        <p className={live.amount}>{range}<span> ₫</span></p>
        <p>{result.notice || 'Showroom sẽ xác nhận giá chào mua sau khi xem xe.'}</p>
      </div>
      <div className={live.estimateBody}>
        <div className={live.estimateMeta}>
          <span><CalculatorOutlined aria-hidden="true" /> {method}</span>
          {Number.isFinite(when.getTime()) && <span><ClockCircleOutlined aria-hidden="true" /> <time dateTime={when.toISOString()}>{dateTime.format(when)}</time></span>}
        </div>
        {result.analysisMode === 'SOURCE_BASED' && (
          <Alert type="info" showIcon
            title="Giá tham khảo dựa trên dữ liệu đã đối chiếu. Phần giải thích AI tạm thời chưa có." />
        )}
        {result.explanation?.length > 0 && <div className={live.explanation}>
          <h3>Căn cứ định giá</h3>
          <ul>{result.explanation.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </div>}
        {sources.size > 0 && <div className={live.sourceSection}>
          <h3>Dữ liệu đối chiếu</h3>
          <ul className={live.sourceList}>
            {[...sources].map(([kind, count]) => <li key={kind}>
              <strong>{pricingSources[kind].label}</strong>
              <span>{number.format(count)} {pricingSources[kind].unit}</span>
            </li>)}
          </ul>
        </div>}
        <div className={live.estimateActions}>
          {onEdit && <Button size="large" icon={<EditOutlined />} onClick={onEdit} disabled={waiting}>Sửa thông tin xe</Button>}
          {onLater && <Button size="large" onClick={onLater} disabled={waiting}>Liên hệ sau</Button>}
          <Button size="large" type="primary" icon={<PhoneOutlined />} onClick={onContact} disabled={waiting}>Liên hệ showroom</Button>
        </div>
      </div>
    </section>
  )
}

function missingFields(fields, values) {
  return fields.filter(field => {
    if (!field.required) return false
    const value = values[field.id]
    if (field.type === 'IMAGE') return !Array.isArray(value) || value.length < Math.max(field.config?.minCount || 0, 1)
    return value == null || (typeof value === 'string' && !value.trim())
  }).map(({ id }) => id)
}

function restoreDraftAnswers(record) {
  const restored = { ...record.answers }
  for (const { id, fieldId, phase } of record.evidence ?? []) {
    if (phase !== 'assessment') continue
    const ids = Array.isArray(restored[fieldId]) ? restored[fieldId] : []
    if (!ids.includes(id)) restored[fieldId] = [...ids, id]
  }
  return restored
}

function vehicleNameOf(vehicle = {}) {
  const make = typeof vehicle.make === 'string' ? vehicle.make.trim() : ''
  const model = typeof vehicle.model === 'string' ? vehicle.model.trim() : ''
  const modelIncludesMake = make && model?.toLowerCase().startsWith(`${make.toLowerCase()} `)
  return modelIncludesMake ? model : [make, model].filter(Boolean).join(' ')
}

function VehicleAside({ answers, fields, assessment }) {
  const requiredFields = fields.filter(field => field.required)
  const remaining = missingFields(requiredFields, answers).length
  const vehicleName = vehicleNameOf(answers)
  const vehicleInfo = [answers.variant, answers.year, Number.isFinite(answers.mileage) ? `${number.format(answers.mileage)} km` : null]
    .filter(Boolean).join(' · ')

  return (
    <aside className={styles.sidebar} aria-label="Tóm tắt hồ sơ">
      <section className={live.vehicleSummary}>
        <div className={live.vehicleLead}>
          <span className={styles.sectionIcon} aria-hidden="true"><CarOutlined /></span>
          <div><h2>{vehicleName || 'Hồ sơ xe'}</h2>{vehicleInfo && <p>{vehicleInfo}</p>}</div>
        </div>
        {assessment ? (
          <div className={live.statusLine}><CheckOutlined aria-hidden="true" /><span>Phiếu đã nộp</span></div>
        ) : requiredFields.length > 0 && (
          <div className={live.statusLine} aria-live="polite">
            <FileDoneOutlined aria-hidden="true" />
            <span>{remaining ? `Còn ${remaining} mục bắt buộc` : 'Đủ các mục bắt buộc'}</span>
          </div>
        )}
      </section>
      <div className={live.privateNote}><SafetyCertificateOutlined aria-hidden="true" />
        <p>Ảnh chỉ hiển thị trong hồ sơ của bạn. Showroom sẽ kiểm tra xe trước khi xác nhận giá thu mua.</p>
      </div>
    </aside>
  )
}

function ContactPanel({ vehicleName }) {
  const contact = useContactInfo()
  const channels = [
    contact.phoneHref && { label: 'Gọi showroom', href: contact.phoneHref, text: contact.phoneDisplay },
    contact.zaloUrl && { label: 'Zalo', href: contact.zaloUrl, text: 'Nhắn tin qua Zalo' },
    contact.messengerUrl && { label: 'Messenger', href: contact.messengerUrl, text: 'Nhắn tin qua Facebook' },
    contact.directionsUrl && { label: 'Đến showroom', href: contact.directionsUrl, text: contact.showroomAddress },
  ].filter(Boolean)
  return (
    <Section title="Liên hệ showroom" icon={<PhoneOutlined />} description={contact.showroomName} className={live.contactPanel}>
      <p>{vehicleName
        ? <>Cho showroom biết bạn muốn bán <strong>{vehicleName}</strong> để được hướng dẫn kiểm tra và nhận giá chào mua.</>
        : 'Cho showroom biết xe bạn muốn bán để được hướng dẫn kiểm tra và nhận giá chào mua.'}</p>
      {channels.length ? <div className={styles.channels}>{channels.map(channel => (
        <a key={channel.label} href={channel.href} target={channel.href.startsWith('tel:') ? undefined : '_blank'} rel="noreferrer">
          <span><strong>{channel.label}</strong><small>{channel.text}</small></span><ArrowRightOutlined aria-hidden="true" />
        </a>
      ))}</div> : <Alert showIcon type="info" title="Chưa có kênh liên hệ khả dụng" />}
      <Button className={styles.backButton} size="large" href="/lien-he">Xem thông tin showroom</Button>
    </Section>
  )
}

async function readSavedPrice(id) {
  try {
    const result = await liveValuationApi.getLatestValuation(id)
    return { result: result.status === 'ESTIMATED' ? result : null, error: false }
  } catch {
    return { result: null, error: true }
  }
}

async function loadWorkspace(record) {
  const templateKey = record?.templateKey || 'GASOLINE'
  if (record?.status !== 'SUBMITTED') {
    return { record, templateKey, template: await liveValuationApi.getTemplate(templateKey), savedPrice: null }
  }
  const [template, savedPrice] = await Promise.all([
    liveValuationApi.getTemplate(templateKey).catch(() => null),
    readSavedPrice(record.id),
  ])
  return { record, templateKey, template: template?.revision === record.revision ? template : null, savedPrice }
}

function AssessmentHistory({ open, page, onClose, onLoad, onPick, onNew, waiting }) {
  return (
    <Modal open={open} title="Hồ sơ đã thẩm định" onCancel={onClose} footer={null} width={640}>
      {page.error && <Alert type="warning" showIcon title="Chưa tải được hồ sơ"
        action={<Button size="small" onClick={() => onLoad(page.retryCursor)} loading={page.loading}>Thử lại</Button>} />}
      {page.loading && page.items.length === 0 && <Skeleton active paragraph={{ rows: 2 }} />}
      {!page.loading && !page.error && page.items.length === 0 && <p>Bạn chưa nộp phiếu kiểm định nào.</p>}
      {page.items.length > 0 && <ul className={live.historyList}>
        {page.items.map(item => {
          const vehicle = item.vehicle || {}
          return <li className={live.historyRow} key={item.id}>
            <div>
              <strong>{vehicleNameOf(vehicle) || 'Hồ sơ xe'}</strong>
              <span>{[vehicle.variant, vehicle.year, Number.isFinite(vehicle.mileage) ? `${number.format(vehicle.mileage)} km` : null].filter(Boolean).join(' · ')}</span>
              <span><Timestamp value={item.submittedAt} /> · {statusText[item.assessmentStatus] || 'Đã nộp'}</span>
            </div>
            <Button disabled={waiting} onClick={() => onPick(item.id)}
              aria-label={`Xem hồ sơ ${vehicleNameOf(vehicle) || 'xe'}`}>Xem hồ sơ</Button>
          </li>
        })}
      </ul>}
      <div className={live.historyActions}>
        {page.nextCursor && <Button loading={page.loading} disabled={waiting} onClick={() => onLoad(page.nextCursor)}>Xem thêm</Button>}
        <Button type="primary" icon={<PlusOutlined />} disabled={waiting} onClick={onNew}>Thẩm định xe khác</Button>
      </div>
    </Modal>
  )
}

function LiveSellCarFlow({ owner }) {
  const [load, setLoad] = useState('loading')
  const [templateKey, setTemplateKey] = useState('GASOLINE')
  const [template, setTemplate] = useState(null)
  const [assessmentId, setAssessmentId] = useState('')
  const [answers, setAnswers] = useState({})
  const [assessment, setAssessment] = useState(null)
  const [pricingForm, setPricingForm] = useState(null)
  const [pricingAnswers, setPricingAnswers] = useState({})
  const [priceResult, setPriceResult] = useState(null)
  const [editPriceInputs, setEditPriceInputs] = useState(false)
  const [step, setStep] = useState(0)
  const [busy, setBusy] = useState('')
  const [uploading, setUploading] = useState('')
  const [uploadError, setUploadError] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [missing, setMissing] = useState([])
  const [attemptId, setAttemptId] = useState('')
  const [savedPrice, setSavedPrice] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState({ items: [], nextCursor: null, loading: false, error: false })
  const [pendingNavigation, setPendingNavigation] = useState(null)
  const [workspaceVersion, setWorkspaceVersion] = useState(0)
  const content = useRef(null)
  const priceInputs = useRef(null)
  const historyRequest = useRef(0)
  const keyForAssessment = useMemo(() => `trustcar:cpo-assessment:${owner}`, [owner])
  const valuationStorageKey = `${keyForAssessment}:${assessmentId}:valuation`

  const applyWorkspace = useCallback(({ record, templateKey: selectedKey, template: loadedTemplate, savedPrice: latest }) => {
    setTemplateKey(selectedKey)
    setTemplate(loadedTemplate)
    setAssessmentId(record?.id ?? '')
    setAnswers(record?.status === 'DRAFT' ? restoreDraftAnswers(record) : record?.submission?.answers || record?.answers || {})
    setAssessment(record?.status === 'SUBMITTED'
      ? { assessment: record.submission?.assessment, submittedAt: record.submittedAt, revision: record.revision } : null)
    setSavedPrice(latest)
    setPricingForm(null)
    setPricingAnswers({})
    setAttemptId('')
    setPriceResult(null)
    setEditPriceInputs(false)
    setMissing([])
    setUploadError(null)
    setStep(0)
    setWorkspaceVersion(current => current + 1)
    if (record) safeStorage('set', keyForAssessment, record.id)
    else safeStorage('remove', keyForAssessment)
    setLoad('ready')
  }, [keyForAssessment])

  useEffect(() => {
    let active = true
    async function initialize() {
      try {
        const savedId = safeStorage('get', keyForAssessment)
        let record = null
        if (savedId) {
          try { record = await liveValuationApi.getAssessment(savedId) }
          catch (failure) { if (failure?.response?.status !== 404) throw failure }
        }
        const workspace = await loadWorkspace(record)
        if (active) applyWorkspace(workspace)
      } catch (failure) {
        if (active) { setError(errorText(failure)); setLoad('error') }
      }
    }
    initialize()
    return () => { active = false }
  }, [applyWorkspace, keyForAssessment])

  const eligible = assessment?.assessment?.status === 'PRELIMINARY_ELIGIBLE'
  const hasAssessment = Boolean(assessment)
  const fields = template?.fields || []
  const vehicleFields = fields.filter(field => ['make', 'model', 'year', 'mileage', 'variant'].includes(field.id))
  const inspectionFields = fields.filter(field => !vehicleFields.includes(field) && field.type !== 'IMAGE')
  const evidenceFields = fields.filter(field => field.type === 'IMAGE')
  const errorsForMissing = new Set(missing)
  const waiting = Boolean(busy || uploading)
  const isCalculating = busy === 'price'
  const pricingBlocked = pricingForm?.status === 'BLOCKED' && pricingForm.reason !== 'VALUATION_INPUT_REQUIRED'
  const hasPrice = priceResult?.status === 'ESTIMATED'

  function focusStep(next) {
    setStep(next)
    requestAnimationFrame(() => {
      content.current?.scrollIntoView({ block: 'start' })
      content.current?.focus({ preventScroll: true })
    })
  }

  async function loadHistory(cursor) {
    const requestId = ++historyRequest.current
    setHistoryPage(current => ({ ...current, loading: true, error: false, retryCursor: cursor }))
    try {
      const page = await liveValuationApi.listAssessments(cursor)
      if (requestId !== historyRequest.current) return
      setHistoryPage(current => {
        const seen = new Set(current.items.map(item => item.id))
        const items = cursor ? [...current.items, ...page.items.filter(item => !seen.has(item.id))] : page.items
        return { items, nextCursor: page.nextCursor, loading: false, error: false }
      })
    } catch {
      if (requestId === historyRequest.current) {
        setHistoryPage(current => ({ ...current, loading: false, error: true }))
      }
    }
  }

  function openHistory() {
    setHistoryOpen(true)
    void loadHistory()
  }

  async function switchWorkspace({ id }) {
    setHistoryOpen(false)
    setPendingNavigation(null)
    setBusy('workspace')
    setError('')
    setNotice('')
    try {
      const record = id ? await liveValuationApi.getAssessment(id) : null
      applyWorkspace(await loadWorkspace(record))
      focusStep(0)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy('')
    }
  }

  function requestWorkspace(id) {
    if (waiting) return
    if (id && id === assessmentId) {
      setHistoryOpen(false)
      focusStep(0)
      return
    }
    const selection = { id }
    if (!hasAssessment && (assessmentId || Object.keys(answers).length > 0)) {
      setHistoryOpen(false)
      setPendingNavigation(selection)
    } else {
      void switchWorkspace(selection)
    }
  }

  function changeAnswer(fieldId, value) {
    setAnswers(current => ({ ...current, [fieldId]: value }))
    setMissing(current => current.filter(id => id !== fieldId))
    setNotice('')
  }

  function requestAnswers(source, availableFields) {
    const allowed = new Set(availableFields.map(field => field.id))
    return Object.fromEntries(Object.entries(source).filter(([id]) => allowed.has(id))
      .map(([id, value]) => [id, value === '' ? null : value]))
  }

  async function saveDraft() {
    const payloadAnswers = requestAnswers(answers, fields)
    const saved = assessmentId
      ? await liveValuationApi.updateAssessment(assessmentId, { revision: template.revision, answers: payloadAnswers })
      : await liveValuationApi.createAssessment({ templateKey, revision: template.revision, answers: payloadAnswers })
    if (!assessmentId) {
      setAssessmentId(saved.id)
      safeStorage('set', keyForAssessment, saved.id)
    }
    return saved
  }

  async function uploadFiles(field, files, phase = 'assessment') {
    if (!assessmentId && phase === 'valuation') return []
    setError('')
    setNotice('')
    setUploadError(null)
    setUploading(field.id)
    const current = phase === 'assessment' ? answers[field.id] : pricingAnswers[field.id]
    const refs = Array.isArray(current) ? [...current] : []
    const initialCount = refs.length
    let syncing = false
    try {
      const id = assessmentId || (await saveDraft()).id
      for (const file of files) {
        const saved = await liveValuationApi.uploadEvidence(id, field.id, file)
        refs.push(saved.id)
      }
      if (phase === 'assessment') {
        syncing = true
        await liveValuationApi.updateAssessment(id, { revision: template.revision, answers: { [field.id]: refs } })
      }
      setNotice('Ảnh đã được tải lên.')
    } catch (failure) {
      const message = syncing
        ? 'Ảnh đã tải lên. Chọn Lưu nháp để thử gắn ảnh vào phiếu lần nữa.'
        : `Không thể tải hết ảnh đã chọn. ${errorText(failure)}`
      setUploadError({ id: field.id, message })
    } finally {
      if (refs.length > initialCount) {
        if (phase === 'assessment') {
          setAnswers(value => ({ ...value, [field.id]: refs }))
          setMissing(value => value.filter(id => id !== field.id))
        } else {
          setAttemptId(idForAttempt())
          setPriceResult(null)
          safeStorage('remove', valuationStorageKey)
          setPricingAnswers(value => ({ ...value, [field.id]: refs }))
        }
      }
      setUploading('')
    }
    return refs.slice(initialCount)
  }

  async function submitAssessment() {
    setBusy('submit')
    setUploadError(null)
    setError('')
    setNotice('')
    setMissing([])
    try {
      const saved = await saveDraft()
      const requiredMissing = missingFields(fields, answers)
      const serverMissing = saved.missingFieldIds || []
      const missingIds = [...new Set([...requiredMissing, ...serverMissing])]
      if (missingIds.length) {
        setMissing(missingIds)
        setError('Hoàn thiện các mục bắt buộc trước khi nộp phiếu.')
        return
      }
      const result = await liveValuationApi.submitAssessment(saved.id, template.revision)
      setAssessment({ assessment: result.assessment, submittedAt: result.submittedAt, revision: result.revision })
      setAnswers(current => ({ ...current }))
      setNotice('Đã nộp phiếu kiểm định sơ bộ.')
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy('')
    }
  }

  async function openPricing() {
    if (!assessmentId || !eligible || waiting) return
    if (pricingForm && !pricingBlocked) { focusStep(1); return }
    setBusy('form')
    setError('')
    setNotice('')
    try {
      const form = await liveValuationApi.getValuationForm(assessmentId)
      setPricingForm(form)
      setMissing(form.missingFieldIds || [])
      let restored = null
      try { restored = JSON.parse(safeStorage('get', valuationStorageKey) || 'null') } catch { restored = null }
      const nextAnswers = { ...(form.answers || {}), ...(restored?.answers || {}) }
      const matchingType = priceTypeOf(form) === priceTypeOf(restored)
      setPricingAnswers(nextAnswers)
      setAttemptId((matchingType && restored?.attemptId) || idForAttempt())
      setPriceResult(form.status === 'READY' && matchingType && restored?.result?.status === 'ESTIMATED' &&
        priceTypeOf(restored.result) === priceTypeOf(form) ? restored.result : null)
      focusStep(1)
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy('')
    }
  }

  function changePricingAnswer(fieldId, value) {
    setPricingAnswers(current => ({ ...current, [fieldId]: value }))
    setPriceResult(null)
    setAttemptId(idForAttempt())
    safeStorage('remove', valuationStorageKey)
    setNotice('')
  }

  function editValuationInputs() {
    setEditPriceInputs(true)
    requestAnimationFrame(() => {
      priceInputs.current?.scrollIntoView({ block: 'start' })
      priceInputs.current?.focus({ preventScroll: true })
    })
  }

  async function calculatePrice() {
    if (!assessmentId || !pricingForm || pricingBlocked || waiting) return
    const missingIds = missingFields(pricingForm.fields, pricingAnswers)
    setMissing(missingIds)
    if (missingIds.length) { setError('Bổ sung thông tin còn thiếu để tính giá.'); return }
    const activeAttempt = !attemptId || needsNewAttempt(priceResult?.reason)
      ? idForAttempt() : attemptId
    const priceType = priceTypeOf(pricingForm)
    setAttemptId(activeAttempt)
    setBusy('price')
    setError('')
    setNotice('')
    const attempt = { attemptId: activeAttempt, answers: pricingAnswers, priceType }
    safeStorage('set', valuationStorageKey, JSON.stringify(attempt))
    try {
      const response = await liveValuationApi.estimate(assessmentId, activeAttempt,
        requestAnswers(pricingAnswers, pricingForm.fields), priceType === PURCHASE_REFERENCE ? priceType : undefined)
      const result = response.status === 'ESTIMATED' && priceTypeOf(response) !== priceType
        ? { status: 'UNAVAILABLE', reason: 'PURCHASE_QUOTE_UNAVAILABLE' } : response
      setPriceResult(result)
      safeStorage('set', valuationStorageKey, JSON.stringify({ ...attempt, result }))
      if (result.status === 'BLOCKED' && result.missingFieldIds?.length) setMissing(result.missingFieldIds)
      if (result.status === 'ESTIMATED') {
        setSavedPrice({ result, error: false })
        setEditPriceInputs(false)
        focusStep(1)
      }
    } catch (failure) {
      setError(errorText(failure))
    } finally {
      setBusy('')
    }
  }

  function renderFields(items, values, onChange, phase, layout = styles.fieldGrid) {
    return <div className={layout}>{items.map(field => (
      <div className={live.fieldCell} data-field={field.id} data-type={field.type} key={field.id}>
        <DynamicField field={field} value={values[field.id]} disabled={waiting}
          uploading={uploading === field.id} storedCount={Array.isArray(values[field.id]) ? values[field.id].length : 0}
          assessmentId={assessmentId}
          error={uploadError?.id === field.id ? uploadError.message
            : errorsForMissing.has(field.id) ? 'Vui lòng hoàn tất mục này.' : ''}
          onChange={onChange} onUpload={(item, files) => uploadFiles(item, files, phase)} />
      </div>
    ))}</div>
  }

  const historyControls = <>
    <div className={live.historyToolbar}>
      <Button icon={<HistoryOutlined />} onClick={openHistory} disabled={waiting}>Hồ sơ đã thẩm định</Button>
      {hasAssessment && <Button icon={<PlusOutlined />} onClick={() => requestWorkspace('')} disabled={waiting}>Thẩm định xe khác</Button>}
    </div>
    <AssessmentHistory open={historyOpen} page={historyPage} onClose={() => setHistoryOpen(false)}
      onLoad={loadHistory} onPick={requestWorkspace} onNew={() => requestWorkspace('')} waiting={waiting} />
    <Modal title="Bạn đang có phiếu chưa nộp" open={Boolean(pendingNavigation)}
      okText="Chuyển hồ sơ" cancelText="Ở lại" onCancel={() => setPendingNavigation(null)}
      onOk={() => pendingNavigation && switchWorkspace(pendingNavigation)}>
      <p>Nội dung chưa lưu sẽ mất nếu bạn chuyển. Chọn Ở lại để tiếp tục phiếu đang nhập.</p>
    </Modal>
  </>

  if (load === 'loading') return <Section title="Đang mở phiếu đánh giá"><Skeleton active /></Section>
  if (load === 'error') return <div className={styles.stack}>
    {historyControls}
    <Alert showIcon type="error" title="Chưa thể mở phiếu kiểm định" description={error}
      action={<Button icon={<ReloadOutlined />} onClick={() => window.location.reload()}>Thử lại</Button>} />
    <ContactPanel />
  </div>

  return (
    <>
      {historyControls}
      <Steps step={step} eligible={eligible} hasAssessment={hasAssessment} waiting={waiting}
        onSelect={next => (next === 1 ? openPricing() : focusStep(next))} />
      <div className={`${styles.workspace} ${live.workspace}`}>
        <div className={`${styles.stack} ${styles.stage} ${live.stage}`} ref={content} tabIndex={-1} aria-busy={waiting}>
          {error && <Alert showIcon type="error" title={error} />}
          {notice && <Alert showIcon type="success" title={notice} />}
          {step === 0 && (hasAssessment ? (
            <>
              <AssessmentSummary assessment={assessment} template={template}
                onPrice={openPricing} onContact={savedPrice?.result ? undefined : () => focusStep(2)}
                waiting={waiting} loadingPrice={busy === 'form'} />
              {savedPrice?.result && <PriceResult result={savedPrice.result} onContact={() => focusStep(2)} waiting={waiting} />}
              {savedPrice?.error && <Alert showIcon type="warning" title="Chưa tải được giá đã lưu"
                action={<Button size="small" loading={busy === 'savedPrice'} disabled={waiting} onClick={async () => {
                  setBusy('savedPrice')
                  setSavedPrice(await readSavedPrice(assessmentId))
                  setBusy('')
                }}>Thử lại</Button>} />}
              {savedPrice && !savedPrice.result && !savedPrice.error && <p>Hồ sơ chưa có giá tham khảo đã lưu.</p>}
            </>
          ) : (
            <div className={styles.stack} key={workspaceVersion}>
              <Section title="Thông tin xe" icon={<CarOutlined />} description="Nhập thông tin xe theo giấy tờ và đồng hồ ODO.">
                {!assessmentId && <div className={live.templateField}><Field id="live-template" label="Loại xe" required>
                  <Select id="live-template" size="large" value={templateKey} disabled={waiting}
                    options={[{ value: 'GASOLINE', label: 'Xe xăng' }, { value: 'ELECTRIC', label: 'Xe điện' }]}
                    onChange={async key => {
                      setBusy('template'); setError('')
                      try {
                        const nextTemplate = await liveValuationApi.getTemplate(key)
                        setTemplateKey(key)
                        setTemplate(nextTemplate)
                        setAnswers({})
                        setMissing([])
                        setUploadError(null)
                      }
                      catch (failure) { setError(errorText(failure)) }
                      finally { setBusy('') }
                    }} />
                </Field></div>}
                {renderFields(vehicleFields, answers, changeAnswer, 'assessment', live.vehicleGrid)}
              </Section>
              <Section title="Tiêu chí kiểm định của showroom" icon={<FileDoneOutlined />}
                description="Kết quả tự đánh giá là sơ bộ; showroom sẽ xác minh trực tiếp trước khi thu mua.">
                {template.criteria?.map(criterion => criterion.onsite && (
                  <div className={styles.criterion} key={criterion.id}><strong>{criterion.label}</strong><Tag>Kiểm tra trực tiếp</Tag></div>
                ))}
                {inspectionFields.length > 0 && renderFields(inspectionFields, answers, changeAnswer, 'assessment', live.checklist)}
                {evidenceFields.length > 0 && <div className={live.evidenceSection}>
                  <h3>Ảnh kiểm định</h3>
                  {renderFields(evidenceFields, answers, changeAnswer, 'assessment', live.evidenceGrid)}
                </div>}
              </Section>
              <div className={styles.actions}>
                <Button size="large" disabled={waiting} onClick={async () => { setBusy('save'); setError(''); setNotice(''); try { await saveDraft(); setUploadError(null); setNotice('Bản nháp đã được lưu trên hệ thống.') } catch (failure) { setError(errorText(failure)) } finally { setBusy('') } }} loading={busy === 'save'}>Lưu nháp</Button>
                <Button type="primary" size="large" icon={<ArrowRightOutlined />} loading={busy === 'submit'} disabled={waiting} onClick={submitAssessment}>Nộp phiếu kiểm định</Button>
              </div>
            </div>
          ))}

          {step === 1 && (
            <div className={styles.stack}>
              {hasPrice && <PriceResult result={priceResult} onContact={() => focusStep(2)}
                onEdit={pricingBlocked || editPriceInputs ? undefined : editValuationInputs} onLater={openHistory} waiting={waiting} />}
              {pricingBlocked && !hasPrice && (
                <Alert showIcon type="info" title="Chưa thể định giá" description={resultText[pricingForm.reason] || 'Showroom chưa thể định giá hồ sơ này.'} />
              )}
              {!isCalculating && !hasPrice && priceResult?.status === 'BLOCKED' && <Alert showIcon type="info"
                title="Chưa thể tính giá" description={resultText[priceResult.reason] || 'Bổ sung thông tin hoặc liên hệ showroom.'} />}
              {!isCalculating && !hasPrice && priceResult?.status === 'UNAVAILABLE' && <Alert showIcon type="warning"
                title="Chưa thể tính giá tham khảo" description={resultText[priceResult.reason] || resultText.VALUATION_UNAVAILABLE} />}
              {isCalculating && (
                <div className={live.calculation} role="status">
                  <span className={live.calculationLogo} aria-hidden="true">
                    <img src={trustCarLogo} alt="" width={52} height={52} />
                  </span>
                  <div className={live.calculationText}>
                    <strong>TrustCar đang tính giá tham khảo</strong>
                    <p>Đang đối chiếu tình trạng xe với dữ liệu TrustCar và giá thị trường.</p>
                  </div>
                </div>
              )}
              {!pricingBlocked && pricingForm && (!hasPrice || editPriceInputs) && <div ref={priceInputs} tabIndex={-1} className={live.stage}>
                <Section title="Thông tin định giá" icon={<CalculatorOutlined />}
                  description="Kiểm tra đúng tên dòng xe. Nếu biết phiên bản, nhập riêng tên phiên bản, ví dụ 1.8V.">
                  {renderFields(pricingForm.fields || [], pricingAnswers, changePricingAnswer, 'valuation')}
                </Section>
              </div>}
              <div className={styles.actions}>
                <Button size="large" icon={<ArrowLeftOutlined />} disabled={waiting} onClick={() => focusStep(0)}>Kết quả kiểm định</Button>
                {(!hasPrice || editPriceInputs) && <div className={styles.endActions}>
                  {!pricingBlocked && <Button size="large" type="primary" icon={<CalculatorOutlined />} loading={isCalculating}
                    disabled={!pricingForm || waiting} onClick={calculatePrice}>
                    {needsNewAttempt(priceResult?.reason) ? 'Tạo lượt định giá mới'
                      : priceResult?.status === 'UNAVAILABLE' ? 'Thử lại'
                        : priceTypeOf(pricingForm) === PURCHASE_REFERENCE ? 'Xem giá thu mua tham khảo' : 'Tính giá tham khảo'}
                  </Button>}
                  {!hasPrice && <Button size="large" icon={<PhoneOutlined />} disabled={waiting} onClick={() => focusStep(2)}>Liên hệ showroom</Button>}
                </div>}
              </div>
            </div>
          )}

          {step === 2 && <div className={styles.stack}><ContactPanel vehicleName={vehicleNameOf(answers)} />
            <Button size="large" onClick={() => focusStep(0)}>Quay lại hồ sơ</Button>
          </div>}
        </div>
        <VehicleAside answers={answers} fields={fields} assessment={assessment} />
      </div>
    </>
  )
}

export default function LiveSellCarPage() {
  const user = useAuthStore(state => state.user)
  const mode = useThemeStore(state => state.mode)
  const owner = user?._id || user?.id
  const theme = {
    token: mode === 'dark'
      ? { colorPrimary: '#60a5fa', colorBgContainer: '#0d1526', colorBgElevated: '#17233b', colorBorder: '#72839e', borderRadius: 8 }
      : { colorPrimary: '#1d4ed8', colorInfo: '#1d4ed8', colorBorder: '#7b899e', borderRadius: 8 },
    components: { Button: { primaryColor: mode === 'dark' ? '#0b1f3a' : '#fff' } },
  }
  return (
    <ConfigProvider theme={theme}>
      <div className={`${styles.shell} ${live.page}`}>
        <header className={`${styles.masthead} ${live.masthead}`}>
          <div className={styles.introCopy}>
            <h1>Bán xe cho showroom</h1>
            <p>Kiểm định sơ bộ và xem khoảng giá dựa trên tình trạng xe, kho TrustCar và dữ liệu thị trường.</p>
          </div>
          <div className={styles.showroomPhoto}><img src={showroomPhoto} alt="Xe tại showroom TrustCar" width="1240" height="744" fetchPriority="high" /></div>
        </header>
        {owner ? <LiveSellCarFlow key={owner} owner={owner} /> : <Alert showIcon type="error" title="Không xác định được tài khoản đang dùng." />}
      </div>
    </ConfigProvider>
  )
}
